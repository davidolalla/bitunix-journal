"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from "recharts";
import { CHART, usd, Segmented, cutoffFor, type RangeKey } from "./panels";

export type TradeLite = {
  id: string;
  symbol: string;
  side: string | null;
  realized_pnl: number | null;
  fee: number | null;
  funding: number | null;
  leverage: number | null;
  open_time: number | null;
  close_time: number | null;
  date: string | null;
};

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const DIAS_LARGO = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const TZ = "Europe/Madrid";

function pnlColor(pnl: number, maxAbs: number): string {
  // Día operado en break-even exacto: tinte neutro, distinto de "sin trades"
  if (pnl === 0 || maxAbs === 0) return "rgba(138, 147, 165, 0.22)";
  const alpha = 0.2 + Math.min(Math.abs(pnl) / maxAbs, 1) * 0.6;
  return pnl > 0 ? `rgba(46, 204, 113, ${alpha})` : `rgba(231, 76, 60, ${alpha})`;
}

// ---- Calendario mensual heatmap de PnL diario ----

export function PnlCalendar({ byDay }: { byDay: { date: string; pnl: number; n: number }[] }) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: TZ });
  const [ym, setYm] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
  const [selected, setSelected] = useState<{ day: number; pnl: number | null; n: number } | null>(
    null
  );

  const map = useMemo(() => new Map(byDay.map((d) => [d.date, d])), [byDay]);
  const monthPrefix = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const firstDow = (new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay() + 6) % 7; // lunes = 0
  const maxAbs = useMemo(() => {
    let m = 0;
    for (const d of byDay) if (d.date.startsWith(monthPrefix)) m = Math.max(m, Math.abs(d.pnl));
    return m;
  }, [byDay, monthPrefix]);

  const monthTotal = byDay
    .filter((d) => d.date.startsWith(monthPrefix))
    .reduce((a, d) => a + d.pnl, 0);

  const cells: ({ day: number; pnl: number | null; n: number } | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${monthPrefix}-${String(day).padStart(2, "0")}`;
    const d = map.get(key);
    cells.push({ day, pnl: d ? d.pnl : null, n: d?.n ?? 0 });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => setYm(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}
          className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-2"
          aria-label="Mes anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="text-center">
          <div className="text-sm font-semibold">
            {MESES[ym.m]} {ym.y}
          </div>
          <div className={`text-xs tabular-nums ${monthTotal >= 0 ? "text-win" : "text-loss"}`}>
            {monthTotal >= 0 ? "+" : ""}
            {usd(monthTotal)}
          </div>
        </div>
        <button
          onClick={() => setYm(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}
          className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-2"
          aria-label="Mes siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted mb-1">
        {DIAS.map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) =>
          c === null ? (
            <div key={i} />
          ) : (
            <button
              key={i}
              onClick={() => setSelected(selected?.day === c.day ? null : c)}
              className={`aspect-square rounded-md flex flex-col items-center justify-center leading-none ${
                selected?.day === c.day ? "ring-1 ring-accent" : ""
              }`}
              style={{ background: c.pnl === null ? "var(--surface-2)" : pnlColor(c.pnl, maxAbs) }}
              title={
                c.pnl === null
                  ? `Día ${c.day}: sin trades`
                  : `Día ${c.day}: ${c.pnl >= 0 ? "+" : ""}${usd(c.pnl)} (${c.n} trades)`
              }
            >
              <span className="text-[10px] text-muted">{c.day}</span>
              {c.pnl !== null && (
                <span className="text-[9px] md:text-[10px] font-semibold tabular-nums mt-0.5">
                  {Math.abs(c.pnl) >= 1000
                    ? `${c.pnl >= 0 ? "+" : "-"}${(Math.abs(c.pnl) / 1000).toFixed(1)}k`
                    : `${c.pnl >= 0 ? "+" : ""}${Math.round(c.pnl)}`}
                </span>
              )}
            </button>
          )
        )}
      </div>
      <div className="mt-3 text-sm text-center min-h-5" aria-live="polite">
        {selected &&
          (selected.pnl === null ? (
            <span className="text-muted">
              {selected.day} de {MESES[ym.m].toLowerCase()}: sin trades
            </span>
          ) : (
            <span className={selected.pnl >= 0 ? "text-win" : "text-loss"}>
              {selected.day} de {MESES[ym.m].toLowerCase()}: {selected.pnl >= 0 ? "+" : ""}
              {usd(selected.pnl)} · {selected.n} {selected.n === 1 ? "trade" : "trades"}
            </span>
          ))}
      </div>
    </div>
  );
}

// ---- PnL acumulado por trade ----

export function CumulativePnl({ trades }: { trades: TradeLite[] }) {
  const [range, setRange] = useState<RangeKey>("all");
  const rows = useMemo(() => {
    const cutoff = cutoffFor(range);
    const filtered = trades.filter(
      (t) => t.realized_pnl !== null && (!cutoff || (t.date ?? "") >= cutoff)
    );
    const out: { i: number; acumulado: number }[] = [];
    let acc = 0;
    for (const t of filtered) {
      acc += t.realized_pnl!;
      out.push({ i: out.length + 1, acumulado: Number(acc.toFixed(2)) });
    }
    return out;
  }, [trades, range]);

  return (
    <div>
      <div className="mb-3">
        <Segmented
          options={[
            { key: "30" as RangeKey, label: "1M" },
            { key: "90" as RangeKey, label: "3M" },
            { key: "365" as RangeKey, label: "1A" },
            { key: "all" as RangeKey, label: "Todo" },
          ]}
          value={range}
          onChange={setRange}
        />
      </div>
      {rows.length < 2 ? (
        <p className="text-sm text-muted py-8 text-center">Sin suficientes trades en este rango.</p>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="i" {...CHART.axis} tickLine={false} axisLine={{ stroke: CHART.grid }} minTickGap={30} />
            <YAxis {...CHART.axis} tickLine={false} axisLine={false} width={50} />
            <Tooltip
              contentStyle={CHART.tooltip}
              formatter={(v) => [usd(Number(v ?? 0)), "PnL acumulado"]}
              labelFormatter={(l) => `Trade nº ${l}`}
              labelStyle={{ color: "#8a93a5" }}
            />
            <ReferenceLine y={0} stroke={CHART.grid} />
            <Line type="monotone" dataKey="acumulado" stroke={CHART.accent} strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// ---- Histograma de distribución de PnL por trade ----

export function PnlHistogram({ trades }: { trades: TradeLite[] }) {
  const rows = useMemo(() => {
    const pnls = trades.map((t) => t.realized_pnl).filter((p): p is number => p !== null);
    if (pnls.length < 3) return [];
    const maxAbs = Math.max(...pnls.map(Math.abs));
    const nBuckets = 9; // impar: bucket central alrededor de 0
    const width = (2 * maxAbs) / nBuckets || 1;
    const buckets = Array.from({ length: nBuckets }, (_, i) => {
      const from = -maxAbs + i * width;
      return { from, to: from + width, n: 0 };
    });
    for (const p of pnls) {
      const idx = Math.min(Math.floor((p + maxAbs) / width), nBuckets - 1);
      buckets[idx].n++;
    }
    return buckets.map((b) => ({
      label: `${usd(b.from)}`,
      mid: (b.from + b.to) / 2,
      n: b.n,
    }));
  }, [trades]);

  if (rows.length === 0)
    return <p className="text-sm text-muted py-8 text-center">Aún no hay suficientes trades.</p>;

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...CHART.axis} tickLine={false} axisLine={{ stroke: CHART.grid }} minTickGap={20} />
        <YAxis {...CHART.axis} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <Tooltip
          contentStyle={CHART.tooltip}
          formatter={(v) => [`${v} trades`, "Cantidad"]}
          labelFormatter={(l) => `PnL ≈ ${l}`}
          labelStyle={{ color: "#8a93a5" }}
        />
        <Bar dataKey="n" radius={[3, 3, 0, 0]} maxBarSize={30}>
          {rows.map((r, i) => (
            <Cell key={i} fill={r.mid >= 0 ? CHART.green : CHART.red} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---- Rendimiento por hora del día / día de la semana ----

function hourInMadrid(ts: number): number {
  return Number(
    new Intl.DateTimeFormat("es-ES", { timeZone: TZ, hour: "numeric", hour12: false }).format(ts)
  );
}

function dowInMadrid(dateStr: string): number {
  return (new Date(dateStr + "T12:00:00Z").getUTCDay() + 6) % 7; // lunes = 0
}

export function TimePerf({ trades }: { trades: TradeLite[] }) {
  const [mode, setMode] = useState<"hora" | "dia">("hora");

  const rows = useMemo(() => {
    if (mode === "hora") {
      const buckets = Array.from({ length: 24 }, (_, h) => ({ label: `${h}h`, pnl: 0, n: 0, wins: 0 }));
      for (const t of trades) {
        if (t.open_time === null || t.realized_pnl === null) continue;
        const b = buckets[hourInMadrid(t.open_time)];
        b.pnl += t.realized_pnl;
        b.n++;
        if (t.realized_pnl > 0) b.wins++;
      }
      return buckets.filter((b) => b.n > 0).map((b) => ({ ...b, winrate: Math.round((b.wins / b.n) * 100) }));
    }
    const buckets = DIAS_LARGO.map((label) => ({ label, pnl: 0, n: 0, wins: 0 }));
    for (const t of trades) {
      if (!t.date || t.realized_pnl === null) continue;
      const b = buckets[dowInMadrid(t.date)];
      b.pnl += t.realized_pnl;
      b.n++;
      if (t.realized_pnl > 0) b.wins++;
    }
    return buckets.filter((b) => b.n > 0).map((b) => ({ ...b, winrate: Math.round((b.wins / b.n) * 100) }));
  }, [trades, mode]);

  return (
    <div>
      <div className="mb-3">
        <Segmented
          options={[
            { key: "hora" as const, label: "Por hora" },
            { key: "dia" as const, label: "Por día semana" },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted py-8 text-center">Sin datos todavía.</p>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...CHART.axis} tickLine={false} axisLine={{ stroke: CHART.grid }} interval={mode === "dia" ? 0 : "preserveStartEnd"} minTickGap={14} angle={mode === "dia" ? -30 : 0} textAnchor={mode === "dia" ? "end" : "middle"} height={mode === "dia" ? 46 : 30} />
            <YAxis yAxisId="l" {...CHART.axis} tickLine={false} axisLine={false} width={44} />
            <YAxis yAxisId="r" orientation="right" {...CHART.axis} tickLine={false} axisLine={false} width={32} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip
              contentStyle={CHART.tooltip}
              formatter={(v, name) =>
                name === "pnl"
                  ? [usd(Number(v ?? 0)), "PnL"]
                  : name === "winrate"
                  ? [`${v}%`, "Winrate"]
                  : [String(v), String(name)]
              }
              labelStyle={{ color: "#8a93a5" }}
            />
            <ReferenceLine yAxisId="l" y={0} stroke={CHART.grid} />
            <Bar yAxisId="l" dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={22}>
              {rows.map((r, i) => (
                <Cell key={i} fill={r.pnl >= 0 ? CHART.green : CHART.red} />
              ))}
            </Bar>
            <Line yAxisId="r" dataKey="winrate" stroke={CHART.blue} strokeWidth={2} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
      <p className="mt-2 text-[11px] text-muted">
        {mode === "hora" ? "Hora de apertura del trade (España). " : ""}Barras: PnL · Línea azul: winrate.
      </p>
    </div>
  );
}

// ---- Duración del trade vs resultado ----

const DUR_BUCKETS = [
  { label: "<5m", max: 5 * 60e3 },
  { label: "5-30m", max: 30 * 60e3 },
  { label: "30m-2h", max: 2 * 3600e3 },
  { label: "2-8h", max: 8 * 3600e3 },
  { label: "8-24h", max: 24 * 3600e3 },
  { label: ">1d", max: Infinity },
];

export function DurationPerf({ trades }: { trades: TradeLite[] }) {
  const rows = useMemo(() => {
    const buckets = DUR_BUCKETS.map((b) => ({ label: b.label, pnl: 0, n: 0, wins: 0 }));
    for (const t of trades) {
      if (t.open_time === null || t.close_time === null || t.realized_pnl === null) continue;
      const dur = t.close_time - t.open_time;
      if (dur < 0) continue;
      const idx = DUR_BUCKETS.findIndex((b) => dur < b.max);
      const b = buckets[idx === -1 ? buckets.length - 1 : idx];
      b.pnl += t.realized_pnl;
      b.n++;
      if (t.realized_pnl > 0) b.wins++;
    }
    return buckets
      .filter((b) => b.n > 0)
      .map((b) => ({ ...b, winrate: Math.round((b.wins / b.n) * 100) }));
  }, [trades]);

  if (rows.length === 0)
    return <p className="text-sm text-muted py-8 text-center">Sin datos todavía.</p>;

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" {...CHART.axis} tickLine={false} axisLine={{ stroke: CHART.grid }} interval={0} />
          <YAxis yAxisId="l" {...CHART.axis} tickLine={false} axisLine={false} width={44} />
          <YAxis yAxisId="r" orientation="right" {...CHART.axis} tickLine={false} axisLine={false} width={32} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
          <Tooltip
            contentStyle={CHART.tooltip}
            formatter={(v, name) =>
              name === "pnl"
                ? [usd(Number(v ?? 0)), "PnL"]
                : name === "winrate"
                ? [`${v}%`, "Winrate"]
                : [String(v), String(name)]
            }
            labelStyle={{ color: "#8a93a5" }}
          />
          <ReferenceLine yAxisId="l" y={0} stroke={CHART.grid} />
          <Bar yAxisId="l" dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={26}>
            {rows.map((r, i) => (
              <Cell key={i} fill={r.pnl >= 0 ? CHART.green : CHART.red} />
            ))}
          </Bar>
          <Line yAxisId="r" dataKey="winrate" stroke={CHART.blue} strokeWidth={2} dot={{ r: 2 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="mt-2 text-[11px] text-muted">
        Cuánto duran tus trades y cómo rinden. En perps, aguantar más = más funding pagado.
      </p>
    </div>
  );
}

// ---- Fees + funding por mes vs PnL ----

export function FeesFunding({ trades }: { trades: TradeLite[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, { bruto: number; fees: number; funding: number }>();
    for (const t of trades) {
      if (!t.date) continue;
      const k = t.date.slice(0, 7);
      const e = map.get(k) ?? { bruto: 0, fees: 0, funding: 0 };
      e.bruto += t.realized_pnl ?? 0;
      // Con signo: el funding es bidireccional (se paga O se cobra) y las fees
      // podrían traer rebates. Convención Bitunix: coste = negativo.
      e.fees += t.fee ?? 0;
      e.funding += t.funding ?? 0;
      map.set(k, e);
    }
    return [...map.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(-12)
      .map(([k, e]) => ({
        label: `${k.slice(5, 7)}/${k.slice(2, 4)}`,
        Bruto: Number(e.bruto.toFixed(2)),
        Fees: Number(e.fees.toFixed(2)),
        Funding: Number(e.funding.toFixed(2)),
        Neto: Number((e.bruto + e.fees + e.funding).toFixed(2)),
      }));
  }, [trades]);

  if (rows.length === 0)
    return <p className="text-sm text-muted py-8 text-center">Sin datos todavía.</p>;

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" {...CHART.axis} tickLine={false} axisLine={{ stroke: CHART.grid }} />
          <YAxis {...CHART.axis} tickLine={false} axisLine={false} width={46} />
          <Tooltip
            contentStyle={CHART.tooltip}
            formatter={(v, name) => [usd(Number(v ?? 0)), String(name)]}
            labelStyle={{ color: "#8a93a5" }}
          />
          <ReferenceLine y={0} stroke={CHART.grid} />
          <Bar dataKey="Bruto" fill={CHART.green} radius={[3, 3, 0, 0]} maxBarSize={18} />
          <Bar dataKey="Fees" fill={CHART.red} radius={[3, 3, 0, 0]} maxBarSize={18} />
          <Bar dataKey="Funding" fill={CHART.orange} radius={[3, 3, 0, 0]} maxBarSize={18} />
          <Line dataKey="Neto" stroke={CHART.accent} strokeWidth={2} dot={{ r: 2 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="mt-2 text-[11px] text-muted">
        Lo que las fees y el funding se comen de tu PnL bruto cada mes. Línea lima: neto real.
      </p>
    </div>
  );
}

// ---- Donut ganadoras vs perdedoras ----

export function WinLossDonut({
  wins,
  losses,
  avgWin,
  avgLoss,
  maxWinStreak,
  maxLossStreak,
}: {
  wins: number;
  losses: number;
  avgWin: number;
  avgLoss: number;
  maxWinStreak: number;
  maxLossStreak: number;
}) {
  const total = wins + losses;
  const winrate = total > 0 ? (wins / total) * 100 : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  const winLen = total > 0 ? (wins / total) * c : 0;

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0">
        <svg width="96" height="96" viewBox="0 0 90 90" aria-label={`Winrate ${winrate.toFixed(0)}%`}>
          <circle cx="45" cy="45" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
          {total > 0 && (
            <circle
              cx="45" cy="45" r={r} fill="none" stroke={CHART.red} strokeWidth="10"
              strokeDasharray={`${c - winLen} ${winLen}`} strokeDashoffset={-winLen}
              transform="rotate(-90 45 45)"
            />
          )}
          {wins > 0 && (
            <circle
              cx="45" cy="45" r={r} fill="none" stroke={CHART.green} strokeWidth="10"
              strokeDasharray={`${winLen} ${c - winLen}`}
              transform="rotate(-90 45 45)" strokeLinecap="round"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums">
          {winrate.toFixed(0)}%
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div>
          <div className="text-[11px] text-muted">Ganancia media</div>
          <div className="font-semibold text-win tabular-nums">{usd(avgWin)}</div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Pérdida media</div>
          <div className="font-semibold text-loss tabular-nums">{usd(avgLoss)}</div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Mejor racha</div>
          <div className="font-semibold text-win">{maxWinStreak} seguidas</div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Peor racha</div>
          <div className="font-semibold text-loss">{maxLossStreak} seguidas</div>
        </div>
      </div>
    </div>
  );
}

// ---- Barras horizontales por categoría (símbolo / lado) ----

export function CatBars({
  rows,
}: {
  rows: { label: string; pnl: number; sub?: string }[];
}) {
  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.pnl)), 1);
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-3 text-sm">
          <div className="w-[30%] min-w-0">
            <div className="font-medium truncate">{r.label}</div>
            {r.sub && <div className="text-[10px] text-muted truncate">{r.sub}</div>}
          </div>
          <div className="flex-1 h-2.5 rounded-full bg-surface-2 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(Math.abs(r.pnl) / maxAbs) * 100}%`,
                background: r.pnl >= 0 ? CHART.green : CHART.red,
              }}
            />
          </div>
          <div
            className={`w-24 text-right tabular-nums font-semibold ${
              r.pnl >= 0 ? "text-win" : "text-loss"
            }`}
          >
            {usd(r.pnl)}
          </div>
        </div>
      ))}
      {rows.length === 0 && <p className="text-sm text-muted py-4 text-center">Sin datos todavía.</p>}
    </div>
  );
}
