"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Bar,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export const CHART = {
  axis: { stroke: "#8a93a5", fontSize: 10 },
  grid: "#232a38",
  tooltip: {
    backgroundColor: "#1a1f2b",
    border: "1px solid #232a38",
    borderRadius: 8,
    fontSize: 12,
    color: "#e6e9ef",
  },
  green: "#2ecc71",
  red: "#e74c3c",
  accent: "#b8f34d",
  accentDim: "#86b62e",
  blue: "#5b8def",
  orange: "#e6a23c",
};

export function usd(v: number) {
  return v.toLocaleString("es-ES", { maximumFractionDigits: 2 }) + " $";
}

// ---- Controles compartidos ----

export type RangeKey = "7" | "30" | "90" | "180" | "365" | "all";
export type GroupKey = "day" | "week" | "month";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "7", label: "7D" },
  { key: "30", label: "1M" },
  { key: "90", label: "3M" },
  { key: "180", label: "6M" },
  { key: "365", label: "1A" },
  { key: "all", label: "Todo" },
];

const GROUPS: { key: GroupKey; label: string }[] = [
  { key: "day", label: "Día" },
  { key: "week", label: "Semana" },
  { key: "month", label: "Mes" },
];

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div className="inline-flex rounded-lg bg-surface-2 p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
            value === o.key ? "bg-accent text-black" : "text-muted hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---- Utilidades de fechas/agrupación (sobre claves YYYY-MM-DD) ----

export function cutoffFor(range: RangeKey): string | null {
  if (range === "all") return null;
  const d = new Date(Date.now() - Number(range) * 86400000);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
}

/** Lunes de la semana de una fecha YYYY-MM-DD */
function weekKey(date: string): string {
  const d = new Date(date + "T12:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function groupSeries(
  rows: { date: string; value: number }[],
  group: GroupKey
): { key: string; value: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = group === "day" ? r.date : group === "week" ? weekKey(r.date) : r.date.slice(0, 7);
    map.set(k, (map.get(k) ?? 0) + r.value);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, value]) => ({ key, value }));
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function labelFor(key: string, group: GroupKey): string {
  if (group === "month") {
    return `${MESES_CORTOS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
  }
  const d = new Date(key + "T12:00:00Z");
  return `${d.getUTCDate()} ${MESES_CORTOS[d.getUTCMonth()]}`;
}

// ---- Panel de comisiones (rango + agrupación + acumulado) ----

export function CommissionsPanel({ data }: { data: { date: string; usd: number }[] }) {
  const [range, setRange] = useState<RangeKey>("90");
  const [group, setGroup] = useState<GroupKey>("day");

  const rows = useMemo(() => {
    const cutoff = cutoffFor(range);
    const filtered = cutoff ? data.filter((d) => d.date >= cutoff) : data;
    const grouped = groupSeries(
      filtered.map((d) => ({ date: d.date, value: d.usd })),
      group
    );
    const out: { label: string; usd: number; acumulado: number }[] = [];
    let acc = 0;
    for (const g of grouped) {
      acc += g.value;
      out.push({ label: labelFor(g.key, group), usd: g.value, acumulado: acc });
    }
    return out;
  }, [data, range, group]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Segmented options={RANGES} value={range} onChange={setRange} />
        <Segmented options={GROUPS} value={group} onChange={setGroup} />
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted py-10 text-center">Sin datos en este rango.</p>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              {...CHART.axis}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              minTickGap={24}
            />
            <YAxis yAxisId="l" {...CHART.axis} tickLine={false} axisLine={false} width={42} />
            <YAxis
              yAxisId="r"
              orientation="right"
              {...CHART.axis}
              tickLine={false}
              axisLine={false}
              width={46}
            />
            <Tooltip
              contentStyle={CHART.tooltip}
              formatter={(v, name) => [usd(Number(v ?? 0)), name === "usd" ? "Comisión" : "Acumulado"]}
              labelStyle={{ color: "#8a93a5" }}
            />
            <Bar yAxisId="l" dataKey="usd" fill={CHART.accent} radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Line
              yAxisId="r"
              dataKey="acumulado"
              stroke={CHART.accentDim}
              strokeWidth={2}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// ---- Panel de equity (rango + modo curva/drawdown) ----

type EquityMode = "equity" | "drawdown";

export function EquityPanel({
  data,
}: {
  data: { date: string; futures_equity: number | null; spot_value_usd: number | null; total_usd: number | null }[];
}) {
  const [range, setRange] = useState<RangeKey>("90");
  const [mode, setMode] = useState<EquityMode>("equity");

  const rows = useMemo(() => {
    const cutoff = cutoffFor(range);
    const filtered = cutoff ? data.filter((d) => d.date >= cutoff) : data;
    const out: {
      label: string;
      Total: number;
      Futuros: number;
      Spot: number;
      Drawdown: number;
    }[] = [];
    let peak = -Infinity;
    for (const d of filtered) {
      const total = d.total_usd ?? 0;
      if (total > peak) peak = total;
      const dd = peak > 0 ? -((peak - total) / peak) * 100 : 0;
      out.push({
        label: labelFor(d.date, "day"),
        Total: total,
        Futuros: d.futures_equity ?? 0,
        Spot: d.spot_value_usd ?? 0,
        Drawdown: Number(dd.toFixed(2)),
      });
    }
    return out;
  }, [data, range]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Segmented options={RANGES} value={range} onChange={setRange} />
        <Segmented
          options={[
            { key: "equity" as EquityMode, label: "Curva" },
            { key: "drawdown" as EquityMode, label: "Drawdown" },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>
      {rows.length < 2 ? (
        <p className="text-sm text-muted py-10 text-center">
          La curva se construye con un snapshot por día de sincronización. Vuelve mañana para ver
          la evolución.
        </p>
      ) : mode === "equity" ? (
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.35} />
                <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              {...CHART.axis}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              minTickGap={24}
            />
            <YAxis {...CHART.axis} tickLine={false} axisLine={false} width={50} domain={["auto", "auto"]} />
            <Tooltip
              contentStyle={CHART.tooltip}
              formatter={(v, name) => [usd(Number(v ?? 0)), String(name)]}
              labelStyle={{ color: "#8a93a5" }}
            />
            <Area type="monotone" dataKey="Total" stroke={CHART.accent} strokeWidth={2} fill="url(#gTotal)" />
            <Area type="monotone" dataKey="Futuros" stroke={CHART.blue} strokeWidth={1.5} fill="none" />
            <Area type="monotone" dataKey="Spot" stroke={CHART.orange} strokeWidth={1.5} fill="none" />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={rows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gDd" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.red} stopOpacity={0} />
                <stop offset="100%" stopColor={CHART.red} stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              {...CHART.axis}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              minTickGap={24}
            />
            <YAxis
              {...CHART.axis}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={CHART.tooltip}
              formatter={(v) => [`${Number(v ?? 0)}%`, "Drawdown"]}
              labelStyle={{ color: "#8a93a5" }}
            />
            <Area type="monotone" dataKey="Drawdown" stroke={CHART.red} strokeWidth={2} fill="url(#gDd)" />
          </AreaChart>
        </ResponsiveContainer>
      )}
      {mode === "drawdown" && (
        <p className="mt-2 text-[11px] text-muted">
          Distancia (%) desde el máximo histórico de la cuenta en el rango elegido.
        </p>
      )}
    </div>
  );
}
