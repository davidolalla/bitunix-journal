import { Download } from "lucide-react";
import SyncButton from "@/components/SyncButton";
import StatCard from "@/components/StatCard";
import { CommissionsChart } from "@/components/charts";
import {
  commissionTotals,
  commissionsByDay,
  recentCommissions,
  monthlyCommissions,
} from "@/lib/queries";
import { getSetting } from "@/lib/db";
import { fmtUsd, fmtDate, fmtNum } from "@/lib/format";

export const dynamic = "force-dynamic";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export default function ComisionesPage() {
  const totals = commissionTotals();
  const days = commissionsByDay(180);
  const recent = recentCommissions(100);
  const monthly = monthlyCommissions(12);
  const goal = Number(getSetting("monthly_goal") ?? 0) || null;

  const activeDays = days.filter((d) => d.usd > 0).length;
  const avgPerActiveDay = activeDays > 0 ? days.reduce((a, d) => a + d.usd, 0) / activeDays : 0;

  // Run-rate del mes: total actual / días transcurridos × días del mes
  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const runRate = dayOfMonth > 0 ? (totals.month / dayOfMonth) * daysInMonth : 0;
  const goalPct = goal ? Math.min((totals.month / goal) * 100, 100) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Comisiones de partner</h1>
          <p className="text-sm text-muted">Ingresos de referidos abonados en tu cuenta spot</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export?tipo=comisiones"
            className="flex items-center gap-2 rounded-lg border border-borderc bg-surface px-3 py-2 text-sm text-muted hover:text-foreground hover:border-accent transition-colors"
          >
            <Download size={15} /> CSV
          </a>
          <SyncButton />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Hoy" value={fmtUsd(totals.today)} tone={totals.today > 0 ? "win" : undefined} />
        <StatCard label="Últimos 7 días" value={fmtUsd(totals.week)} />
        <StatCard
          label="Este mes"
          value={fmtUsd(totals.month)}
          sub={`Ritmo proyectado: ${fmtUsd(runRate)}/mes`}
        />
        <StatCard
          label="Total histórico"
          value={fmtUsd(totals.total)}
          sub={`${totals.count} abonos · media ${fmtUsd(avgPerActiveDay)}/día activo`}
          tone="accent"
        />
      </div>

      {goal && (
        <section className="rounded-xl border border-borderc bg-surface p-5">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-semibold text-muted uppercase tracking-wide">
              Objetivo de {MESES[now.getMonth()]}: {fmtUsd(goal)}
            </span>
            <span className={goalPct !== null && goalPct >= 100 ? "text-win font-semibold" : "text-muted"}>
              {fmtUsd(totals.month)} · {fmtNum(goalPct ?? 0, 0)}%
            </span>
          </div>
          <div className="h-3 rounded-full bg-surface-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                goalPct !== null && goalPct >= 100 ? "bg-win" : "bg-accent"
              }`}
              style={{ width: `${goalPct ?? 0}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            Al ritmo actual acabarías el mes en {fmtUsd(runRate)}
            {goal > 0 && runRate >= goal
              ? " — vas camino de cumplir el objetivo ✅"
              : ` — te faltarían ${fmtUsd(Math.max(goal - runRate, 0))}`}
          </p>
        </section>
      )}

      <section className="rounded-xl border border-borderc bg-surface p-5">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
          Ingresos diarios + acumulado (180 días)
        </h2>
        {days.length > 0 ? (
          <CommissionsChart data={days} />
        ) : (
          <p className="text-sm text-muted py-10 text-center">Sin datos todavía. Pulsa Sincronizar.</p>
        )}
      </section>

      {monthly.length > 0 && (
        <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wide px-5 pt-5 pb-3">
            Resumen mensual
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-y border-borderc">
                  <th className="px-5 py-2 font-medium">Mes</th>
                  <th className="px-5 py-2 font-medium text-right">Abonos</th>
                  <th className="px-5 py-2 font-medium text-right">Total USD</th>
                  <th className="px-5 py-2 font-medium text-right">vs mes anterior</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((m) => (
                  <tr key={m.month} className="border-b border-borderc/50 hover:bg-surface-2">
                    <td className="px-5 py-2 font-medium">
                      {MESES[Number(m.month.slice(5, 7)) - 1]} {m.month.slice(0, 4)}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-muted">{m.n}</td>
                    <td className="px-5 py-2 text-right tabular-nums font-semibold">{fmtUsd(m.usd)}</td>
                    <td
                      className={`px-5 py-2 text-right tabular-nums ${
                        m.change === null ? "text-muted" : m.change >= 0 ? "text-win" : "text-loss"
                      }`}
                    >
                      {m.change === null ? "—" : `${m.change >= 0 ? "+" : ""}${fmtNum(m.change, 1)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide px-5 pt-5 pb-3">
          Últimos abonos
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-y border-borderc">
                <th className="px-5 py-2 font-medium">Fecha</th>
                <th className="px-5 py-2 font-medium">Tipo</th>
                <th className="px-5 py-2 font-medium">Moneda</th>
                <th className="px-5 py-2 font-medium text-right">Cantidad</th>
                <th className="px-5 py-2 font-medium text-right">Valor USD</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((c) => (
                <tr key={c.id} className="border-b border-borderc/50 hover:bg-surface-2">
                  <td className="px-5 py-2 text-muted">{fmtDate(c.ts)}</td>
                  <td className="px-5 py-2">{c.type ?? "—"}</td>
                  <td className="px-5 py-2 font-mono text-xs">{c.coin}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{fmtNum(c.amount, 6)}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-win">{fmtUsd(c.usd_value)}</td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted">
                    No hay abonos sincronizados todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
