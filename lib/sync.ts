import crypto from "crypto";
import { run, batchRun, getSetting, setSetting, type Args } from "./db";
import { logSync } from "./queries";
import { localDay } from "./format";
import { BitunixClient, futuresEquity, TaxRecord, HistoryPosition } from "./bitunix";

const STABLES = new Set(["USDT", "USDC", "USD"]);
const COMMISSION_CODES = ["REFERRAL_COMMISSION", "REFERRAL_CASHBACK"];
const DAY_MS = 24 * 60 * 60 * 1000;

// Evita dos sincronizaciones simultáneas dentro de la misma instancia
// (doble clic en el botón, o botón + cron a la vez).
let syncInFlight: Promise<{ ok: boolean; message: string }> | null = null;

export function runSync() {
  if (syncInFlight) return syncInFlight;
  syncInFlight = doSync().finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

async function doSync() {
  const apiKey = await getSetting("api_key");
  const secret = await getSetting("api_secret");
  if (!apiKey || !secret) {
    throw new Error("Faltan las claves API. Configúralas en Ajustes.");
  }
  const client = new BitunixClient(apiKey, secret);
  const summary: string[] = [];
  const errors: string[] = [];

  // 1. Snapshot de cuenta (futuros + spot). Si falla, no bloquea el resto.
  try {
    const fAccount = await client.futuresAccount("USDT");
    const equity = futuresEquity(fAccount);

    const spot = (await client.spotBalances()) ?? [];
    let spotUsd = 0;
    const unpriced: string[] = [];
    for (const b of spot) {
      const total = parseFloat(b.balance || "0") + parseFloat(b.balanceLocked || "0");
      if (!(total > 0)) continue;
      if (STABLES.has(b.coin?.toUpperCase?.() ?? "")) spotUsd += total;
      else unpriced.push(b.coin);
    }

    await run(
      `INSERT INTO snapshots (date, ts, futures_equity, spot_value_usd, total_usd, raw)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET
         ts = excluded.ts, futures_equity = excluded.futures_equity,
         spot_value_usd = excluded.spot_value_usd, total_usd = excluded.total_usd,
         raw = excluded.raw`,
      [
        localDay(),
        Date.now(),
        equity,
        spotUsd,
        equity + spotUsd,
        JSON.stringify({
          futures: fAccount,
          spotCoins: spot.filter(
            (b) => parseFloat(b.balance || "0") + parseFloat(b.balanceLocked || "0") > 0
          ),
        }),
      ]
    );
    summary.push(`Equity futuros: ${equity.toFixed(2)} USDT · Spot (stables): ${spotUsd.toFixed(2)} USD`);
    if (unpriced.length) summary.push(`Spot sin valorar en USD: ${unpriced.join(", ")}`);
  } catch (e) {
    errors.push(`Snapshot: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 2. Comisiones de partner (Tax Filing → REFERRAL_COMMISSION / REFERRAL_CASHBACK)
  try {
    const n = await syncCommissions(client);
    summary.push(`Comisiones nuevas: ${n}`);
  } catch (e) {
    errors.push(`Comisiones: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 3. Posiciones cerradas de futuros
  try {
    const n = await syncTrades(client);
    summary.push(`Trades nuevos/actualizados: ${n}`);
  } catch (e) {
    errors.push(`Trades: ${e instanceof Error ? e.message : String(e)}`);
  }

  const ok = errors.length === 0;
  const msg = [...summary, ...errors.map((e) => `⚠ ${e}`)].join(" · ");
  await logSync(ok, msg);
  if (!ok && summary.length === 0) throw new Error(msg);
  return { ok, message: msg };
}

async function syncCommissions(client: BitunixClient): Promise<number> {
  // Marca de agua: solo se avanza cuando una pasada completa termina sin errores.
  // Así, un fallo de red a mitad de paginación no deja huecos permanentes
  // (la siguiente pasada repite la ventana entera y el upsert deduplica por id).
  const watermark = Number((await getSetting("commissions_synced_until")) ?? 0);
  const now = Date.now();
  const startMs =
    watermark > 0 ? Math.max(watermark - 3 * DAY_MS, now - 364 * DAY_MS) : now - 364 * DAY_MS;

  const startTime = new Date(startMs).toISOString().replace(/\.\d{3}Z$/, "Z");
  const endTime = new Date(now).toISOString().replace(/\.\d{3}Z$/, "Z");

  let page = 1;
  let inserted = 0;
  // Ordinal por clave para desambiguar registros idénticos sin referenceId.
  const seen = new Map<string, number>();

  for (;;) {
    const res = await client.taxFilingPage({
      startTime,
      endTime,
      dataTypeCodes: COMMISSION_CODES,
      page,
      pageSize: 1000,
    });
    const stmts: { sql: string; args: Args }[] = [];
    for (const r of res?.records ?? []) {
      const row = mapCommission(r, seen);
      if (!row) continue;
      stmts.push({
        sql: `INSERT INTO commissions (id, date, ts, coin, amount, usd_value, type, raw)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO NOTHING`,
        args: [row.id, row.date, row.ts, row.coin, row.amount, row.usd_value, row.type, row.raw],
      });
    }
    inserted += (await batchRun(stmts)).changes;
    if (page >= (res?.pages ?? 1)) break;
    page++;
  }

  await setSetting("commissions_synced_until", String(now));
  return inserted;
}

function mapCommission(r: TaxRecord, seen: Map<string, number>) {
  const amount = parseFloat(r.incomingAmount ?? "0");
  const coin = (r.incomingAsset ?? "").toUpperCase();
  if (!coin || !(amount > 0)) return null;
  // La fecha del ledger viene en UTC; si no trae zona, la tratamos como UTC.
  const iso = /Z|[+-]\d{2}:?\d{2}$/.test(r.date) ? r.date : r.date.replace(" ", "T") + "Z";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return null;

  let id: string;
  if (r.referenceId && String(r.referenceId).length > 0) {
    id = String(r.referenceId);
  } else {
    // Abonos idénticos el mismo día colisionarían en el hash: se añade un
    // ordinal de ocurrencia (estable entre pasadas porque la ventana siempre
    // re-descarga la fecha completa del grupo).
    const base = `${r.date}|${r.labelEn}|${coin}|${amount}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    id = crypto.createHash("sha1").update(n === 1 ? base : `${base}|${n}`).digest("hex");
  }

  return {
    id,
    date: localDay(ts),
    ts,
    coin,
    amount,
    usd_value: STABLES.has(coin) ? amount : null,
    type: r.labelEn ?? String(r.typeId ?? ""),
    raw: JSON.stringify(r),
  };
}

async function syncTrades(client: BitunixClient): Promise<number> {
  // Se pagina SIEMPRE el histórico completo: el filtro startTime de la API es
  // por fecha de APERTURA, y una ventana incremental perdería posiciones
  // mantenidas abiertas más tiempo que el solape. El upsert por positionId
  // hace la pasada idempotente (app de un usuario: ~1 petición por cada 100 posiciones).
  let skip = 0;
  let count = 0;
  for (;;) {
    const res = await client.historyPositions({ skip, limit: 100 });
    const list = res?.positionList ?? [];
    const stmts = list.map((p) => {
      const row = mapPosition(p);
      return {
        sql: `INSERT INTO trades (id, symbol, side, qty, entry_price, close_price, realized_pnl, fee, funding, leverage, open_time, close_time, date, raw)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                close_price = excluded.close_price, realized_pnl = excluded.realized_pnl,
                fee = excluded.fee, funding = excluded.funding,
                close_time = excluded.close_time, date = excluded.date, raw = excluded.raw
              WHERE excluded.raw <> trades.raw`,
        args: [
          row.id, row.symbol, row.side, row.qty, row.entry_price, row.close_price,
          row.realized_pnl, row.fee, row.funding, row.leverage, row.open_time,
          row.close_time, row.date, row.raw,
        ] as Args,
      };
    });
    count += (await batchRun(stmts)).changes;
    skip += list.length;
    const total = Number(res?.total ?? 0);
    if (list.length === 0 || skip >= total) break;
  }
  return count;
}

function mapPosition(p: HistoryPosition) {
  const openTime = Number(p.ctime);
  const closeTime = Number(p.mtime);
  return {
    id: String(p.positionId),
    symbol: p.symbol,
    side: p.side === "LONG" ? "long" : "short",
    qty: parseFloat(p.maxQty || "0"),
    entry_price: parseFloat(p.entryPrice || "0"),
    close_price: parseFloat(p.closePrice || "0"),
    realized_pnl: parseFloat(p.realizedPNL || "0"),
    fee: parseFloat(p.fee || "0"),
    funding: parseFloat(p.funding || "0"),
    leverage: Number(p.leverage) || null,
    open_time: Number.isFinite(openTime) ? openTime : null,
    close_time: Number.isFinite(closeTime) ? closeTime : null,
    date: Number.isFinite(closeTime) ? localDay(closeTime) : null,
    raw: JSON.stringify(p),
  };
}
