import SyncButton from "@/components/SyncButton";
import StatCard from "@/components/StatCard";
import { CommissionsChart, EquityChart } from "@/components/charts";
import {
  commissionTotals,
  commissionsByDay,
  snapshots,
  latestSnapshot,
  tradeStats,
  lastSync,
} from "@/lib/queries";
import { fmtUsd, fmtDate, fmtNum } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function Dashboard() {
  const com = commissionTotals();
  const comDays = commissionsByDay(90);
  const snaps = snapshots(365);
  const latest = latestSnapshot();
  const stats = tradeStats();
  const sync = lastSync();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted">
            {sync
              ? `Última sincronización: ${fmtDate(sync.ts)}${sync.ok ? "" : " (falló)"}`
              : "Sin sincronizar todavía — configura tus claves en Ajustes"}
          </p>
        </div>
        <SyncButton />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Cuenta total"
          value={fmtUsd(latest?.total_usd)}
          sub={latest ? `Futuros ${fmtUsd(latest.futures_equity)} · Spot ${fmtUsd(latest.spot_value_usd)}` : undefined}
          tone="accent"
        />
        <StatCard label="Comisiones hoy" value={fmtUsd(com.today)} tone={com.today > 0 ? "win" : undefined} />
        <StatCard label="Comisiones este mes" value={fmtUsd(com.month)} sub={`Total histórico: ${fmtUsd(com.total)}`} />
        <StatCard
          label="PnL trades"
          value={fmtUsd(stats.pnl)}
          sub={`${stats.n} trades · Winrate ${fmtNum(stats.winrate, 1)}%`}
          tone={stats.pnl >= 0 ? "win" : "loss"}
        />
      </div>

      <section className="rounded-xl border border-borderc bg-surface p-5">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
          Evolución de la cuenta
        </h2>
        {snaps.length > 1 ? (
          <EquityChart data={snaps} />
        ) : (
          <p className="text-sm text-muted py-10 text-center">
            La curva de equity se construye con un snapshot por día. Sincroniza cada día (o deja
            que se acumulen) para ver la evolución.
            {snaps.length === 1 && " Ya tienes el primer punto guardado."}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-5">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
          Comisiones de partner (90 días)
        </h2>
        {comDays.length > 0 ? (
          <CommissionsChart data={comDays} />
        ) : (
          <p className="text-sm text-muted py-10 text-center">
            Aún no hay comisiones sincronizadas.
          </p>
        )}
      </section>
    </div>
  );
}
