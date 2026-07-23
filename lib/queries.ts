import { query, get, run } from "./db";
import { localDay, daysAgo, monthStart } from "./format";

export type CommissionRow = {
  id: string;
  date: string;
  ts: number;
  coin: string;
  amount: number;
  usd_value: number | null;
  type: string | null;
};

export type TradeRow = {
  id: string;
  symbol: string;
  side: string | null;
  qty: number | null;
  entry_price: number | null;
  close_price: number | null;
  realized_pnl: number | null;
  fee: number | null;
  funding: number | null;
  leverage: number | null;
  open_time: number | null;
  close_time: number | null;
  date: string | null;
};

export type SnapshotRow = {
  date: string;
  ts: number;
  futures_equity: number | null;
  spot_value_usd: number | null;
  total_usd: number | null;
};

export type NoteRow = {
  id: number;
  trade_id: string | null;
  date: string;
  content: string;
  tags: string | null;
  created_at: number;
};

// Las fechas (columna date) están en día LOCAL del usuario (Europe/Madrid) y
// los cortes temporales se calculan en JS para no depender de la zona horaria
// del servidor (en Vercel es UTC). En las sumas solo cuentan los abonos
// valorados en USD (usd_value): las monedas no estables se muestran en las
// tablas pero no se suman a 1:1.

// ---- Comisiones ----

export async function commissionsByDay(days?: number) {
  const where = days ? `WHERE date >= ?` : ``;
  return query<{ date: string; usd: number; n: number }>(
    `SELECT date, SUM(COALESCE(usd_value, 0)) AS usd, COUNT(*) AS n
     FROM commissions ${where}
     GROUP BY date ORDER BY date ASC`,
    days ? [daysAgo(days)] : []
  );
}

export async function commissionTotals() {
  const [today, week, month, total] = await Promise.all([
    get<{ usd: number }>(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date = ?`,
      [localDay()]
    ),
    get<{ usd: number }>(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date >= ?`,
      [daysAgo(7)]
    ),
    get<{ usd: number }>(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date >= ?`,
      [monthStart()]
    ),
    get<{ usd: number; n: number }>(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd, COUNT(*) AS n FROM commissions`
    ),
  ]);
  return {
    today: today?.usd ?? 0,
    week: week?.usd ?? 0,
    month: month?.usd ?? 0,
    total: total?.usd ?? 0,
    count: total?.n ?? 0,
  };
}

export async function recentCommissions(limit = 50) {
  return query<CommissionRow>(
    `SELECT id, date, ts, coin, amount, usd_value, type FROM commissions ORDER BY ts DESC LIMIT ?`,
    [limit]
  );
}

/** Resumen mensual de comisiones (últimos N meses) con variación vs mes anterior */
export async function monthlyCommissions(months = 12) {
  const rows = await query<{ month: string; usd: number; n: number }>(
    `SELECT substr(date, 1, 7) AS month,
            SUM(COALESCE(usd_value, 0)) AS usd,
            COUNT(*) AS n
     FROM commissions GROUP BY month ORDER BY month DESC LIMIT ?`,
    [months]
  );
  return rows.map((r, i) => {
    const prev = rows[i + 1];
    const change = prev && prev.usd > 0 ? ((r.usd - prev.usd) / prev.usd) * 100 : null;
    return { ...r, change };
  });
}

// ---- Trades ----

const TRADE_COLS = `id, symbol, side, qty, entry_price, close_price, realized_pnl, fee, funding, leverage, open_time, close_time, date`;

export async function recentTrades(limit = 100) {
  return query<TradeRow>(`SELECT ${TRADE_COLS} FROM trades ORDER BY close_time DESC LIMIT ?`, [
    limit,
  ]);
}

/** Todos los trades (campos de análisis, sin raw) en orden de cierre — alimenta
 *  el calendario de PnL y los gráficos de análisis del cliente. */
export async function tradesForAnalysis() {
  return query<TradeRow>(`SELECT ${TRADE_COLS} FROM trades ORDER BY close_time ASC`);
}

export async function tradeStats() {
  const r = (await get<{
    n: number;
    pnl: number;
    fees: number;
    wins: number;
    losses: number;
    gross_win: number;
    gross_loss: number;
  }>(
    `SELECT COUNT(*) AS n,
            COALESCE(SUM(realized_pnl), 0) AS pnl,
            COALESCE(SUM(fee), 0) AS fees,
            COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
            COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses,
            COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN realized_pnl ELSE 0 END), 0) AS gross_win,
            COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN realized_pnl ELSE 0 END), 0) AS gross_loss
     FROM trades`
  ))!;
  const winrate = r.wins + r.losses > 0 ? (r.wins / (r.wins + r.losses)) * 100 : 0;
  const avg_win = r.wins > 0 ? r.gross_win / r.wins : 0;
  const avg_loss = r.losses > 0 ? r.gross_loss / r.losses : 0;
  const profitFactor = r.gross_loss !== 0 ? r.gross_win / Math.abs(r.gross_loss) : null;
  const expectancy = r.n > 0 ? r.pnl / r.n : 0;
  return { ...r, winrate, avg_win, avg_loss, profitFactor, expectancy };
}

export async function pnlByDay(days?: number) {
  const extra = days ? `AND date >= ?` : ``;
  return query<{ date: string; pnl: number; n: number }>(
    `SELECT date, SUM(realized_pnl) AS pnl, COUNT(*) AS n
     FROM trades WHERE date IS NOT NULL ${extra}
     GROUP BY date ORDER BY date ASC`,
    days ? [daysAgo(days)] : []
  );
}

/** Rendimiento agregado por símbolo (ordenado por nº de trades) */
export async function statsBySymbol(limit = 10) {
  return query<{ symbol: string; n: number; pnl: number; wins: number; losses: number }>(
    `SELECT symbol,
            COUNT(*) AS n,
            COALESCE(SUM(realized_pnl), 0) AS pnl,
            COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
            COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses
     FROM trades GROUP BY symbol ORDER BY n DESC LIMIT ?`,
    [limit]
  );
}

/** Rendimiento long vs short */
export async function statsBySide() {
  return query<{ side: string; n: number; pnl: number; wins: number; losses: number }>(
    `SELECT side,
            COUNT(*) AS n,
            COALESCE(SUM(realized_pnl), 0) AS pnl,
            COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
            COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses
     FROM trades WHERE side IS NOT NULL GROUP BY side`
  );
}

/** Métricas de riesgo: rachas, mejor/peor día y drawdown máximo de la cuenta */
export async function riskMetrics() {
  const [pnls, bestDay, worstDay, snaps] = await Promise.all([
    query<{ realized_pnl: number }>(
      `SELECT realized_pnl FROM trades WHERE realized_pnl IS NOT NULL ORDER BY close_time ASC`
    ),
    get<{ date: string; pnl: number }>(
      `SELECT date, SUM(realized_pnl) AS pnl FROM trades WHERE date IS NOT NULL
       GROUP BY date ORDER BY pnl DESC LIMIT 1`
    ),
    get<{ date: string; pnl: number }>(
      `SELECT date, SUM(realized_pnl) AS pnl FROM trades WHERE date IS NOT NULL
       GROUP BY date ORDER BY pnl ASC LIMIT 1`
    ),
    query<{ total_usd: number }>(
      `SELECT total_usd FROM snapshots WHERE total_usd IS NOT NULL ORDER BY date ASC`
    ),
  ]);

  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let current = 0; // >0 racha ganadora, <0 perdedora
  for (const { realized_pnl } of pnls) {
    if (realized_pnl > 0) current = current > 0 ? current + 1 : 1;
    else if (realized_pnl < 0) current = current < 0 ? current - 1 : -1;
    else continue;
    if (current > maxWinStreak) maxWinStreak = current;
    if (-current > maxLossStreak) maxLossStreak = -current;
  }

  let peak = -Infinity;
  let maxDrawdownPct = 0;
  for (const { total_usd } of snaps) {
    if (total_usd > peak) peak = total_usd;
    else if (peak > 0) {
      const dd = ((peak - total_usd) / peak) * 100;
      if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    }
  }

  return {
    currentStreak: current,
    maxWinStreak,
    maxLossStreak,
    bestDay: bestDay ?? null,
    worstDay: worstDay ?? null,
    maxDrawdownPct,
  };
}

// ---- Snapshots (curva de equity) ----

const SNAPSHOT_COLS = `date, ts, futures_equity, spot_value_usd, total_usd`;

export async function snapshots(days?: number) {
  const where = days ? `WHERE date >= ?` : ``;
  return query<SnapshotRow>(
    `SELECT ${SNAPSHOT_COLS} FROM snapshots ${where} ORDER BY date ASC`,
    days ? [daysAgo(days)] : []
  );
}

export async function latestSnapshot() {
  return get<SnapshotRow>(`SELECT ${SNAPSHOT_COLS} FROM snapshots ORDER BY date DESC LIMIT 1`);
}

// ---- Notas ----

export async function allNotes(limit = 100) {
  return query<NoteRow>(`SELECT * FROM notes ORDER BY created_at DESC LIMIT ?`, [limit]);
}

/** Nº de notas por trade (sobre TODAS las notas, no solo las recientes) */
export async function noteCountsByTrade() {
  const rows = await query<{ trade_id: string; n: number }>(
    `SELECT trade_id, COUNT(*) AS n FROM notes WHERE trade_id IS NOT NULL GROUP BY trade_id`
  );
  return new Map(rows.map((r) => [r.trade_id, Number(r.n)]));
}

export async function addNote(note: {
  trade_id?: string | null;
  date: string;
  content: string;
  tags?: string | null;
}) {
  return run(`INSERT INTO notes (trade_id, date, content, tags, created_at) VALUES (?, ?, ?, ?, ?)`, [
    note.trade_id ?? null,
    note.date,
    note.content,
    note.tags ?? null,
    Date.now(),
  ]);
}

export async function deleteNote(id: number) {
  return run(`DELETE FROM notes WHERE id = ?`, [id]);
}

// ---- Sync log ----

export async function lastSync() {
  return get<{ id: number; ts: number; ok: number; message: string | null }>(
    `SELECT * FROM sync_log ORDER BY ts DESC LIMIT 1`
  );
}

export async function logSync(ok: boolean, message: string) {
  await run(`INSERT INTO sync_log (ts, ok, message) VALUES (?, ?, ?)`, [
    Date.now(),
    ok ? 1 : 0,
    message,
  ]);
}

// Capital deposits
export async function capitalDeposits() {
  return query<{ id: string; date: string; amount: number; description: string | null }>(
    `SELECT * FROM capital_deposits ORDER BY date DESC`
  );
}

export async function capitalDepositsTotal() {
  const row = await get<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM capital_deposits`
  );
  return row?.total ?? 0;
}
