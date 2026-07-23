"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  Bar,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { fmtDay } from "@/lib/format";

const AXIS = { stroke: "#8a93a5", fontSize: 11 };
const GRID = "#232a38";
const TOOLTIP_STYLE = {
  backgroundColor: "#1a1f2b",
  border: "1px solid #232a38",
  borderRadius: 8,
  fontSize: 12,
  color: "#e6e9ef",
};

function usd(v: number) {
  return v.toLocaleString("es-ES", { maximumFractionDigits: 2 }) + " $";
}

/** Barras diarias de comisiones + línea acumulada */
export function CommissionsChart({ data }: { data: { date: string; usd: number }[] }) {
  const rows: { date: string; usd: number; label: string; acumulado: number }[] = [];
  let acc = 0;
  for (const d of data) {
    acc += d.usd;
    rows.push({ ...d, label: fmtDay(d.date), acumulado: acc });
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={rows} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis yAxisId="l" {...AXIS} tickLine={false} axisLine={false} width={55} />
        <YAxis yAxisId="r" orientation="right" {...AXIS} tickLine={false} axisLine={false} width={60} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(v, name) => [usd(Number(v ?? 0)), name === "usd" ? "Comisión" : "Acumulado"]}
          labelStyle={{ color: "#8a93a5" }}
        />
        <Bar yAxisId="l" dataKey="usd" fill="#b8f34d" radius={[3, 3, 0, 0]} maxBarSize={18} />
        <Line yAxisId="r" dataKey="acumulado" stroke="#86b62e" strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Curva de equity (snapshots diarios) */
export function EquityChart({
  data,
}: {
  data: { date: string; futures_equity: number | null; spot_value_usd: number | null; total_usd: number | null }[];
}) {
  const rows = data.map((d) => ({
    label: fmtDay(d.date),
    Futuros: d.futures_equity ?? 0,
    Spot: d.spot_value_usd ?? 0,
    Total: d.total_usd ?? 0,
  }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={rows} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b8f34d" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#b8f34d" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis {...AXIS} tickLine={false} axisLine={false} width={65} domain={["auto", "auto"]} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(v, name) => [usd(Number(v ?? 0)), String(name)]}
          labelStyle={{ color: "#8a93a5" }}
        />
        <Area type="monotone" dataKey="Total" stroke="#b8f34d" strokeWidth={2} fill="url(#gTotal)" />
        <Area type="monotone" dataKey="Futuros" stroke="#5b8def" strokeWidth={1.5} fill="none" />
        <Area type="monotone" dataKey="Spot" stroke="#e6a23c" strokeWidth={1.5} fill="none" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** PnL diario de trades (barras verdes/rojas) */
export function PnlChart({ data }: { data: { date: string; pnl: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: fmtDay(d.date) }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" {...AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis {...AXIS} tickLine={false} axisLine={false} width={60} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(v) => [usd(Number(v ?? 0)), "PnL"]}
          labelStyle={{ color: "#8a93a5" }}
        />
        <Bar dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={18}>
          {rows.map((r, i) => (
            <Cell key={i} fill={r.pnl >= 0 ? "#2ecc71" : "#e74c3c"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
