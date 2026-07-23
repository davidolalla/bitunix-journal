import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SyncButton from "@/components/SyncButton";
import StatCard from "@/components/StatCard";
import { CommissionsPanel, EquityPanel } from "@/components/panels";
import {
  commissionTotals,
  commissionsByDay,
  snapshots,
  latestSnapshot,
  tradeStats,
  lastSync,
  pnlByDay,
} from "@/lib/queries";
import { fmtUsd, fmtDate, fmtNum } from "@/lib/format";
import { monthStart } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const [com, comDays, snaps, latest, stats, sync, pnlMonth] = await Promise.all([
    commissionTotals(),
    commissionsByDay(),
    snapshots(),
    latestSnapshot(),
    tradeStats(),
    lastSync(),
    pnlByDay(45),
  ]);

  const mStart = monthStart();
  const pnlThisMonth = pnlMonth.filter((d) => d.date >= mStart).reduce((a, d) => a + d.pnl, 0);

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Resumen</h1>
          <p className="text-sm text-muted">
            {sync
              ? `Última sincronización: ${fmtDate(sync.ts)}${sync.ok ? "" : " (con avisos)"}`
              : "Sin sincronizar todavía — configura tus claves en Ajustes"}
          </p>
        </div>
        <SyncButton />
      </div>

      {/* Zona esencial: lo básico de un vistazo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <StatCard
          label="Comisiones hoy"
          value={fmtUsd(com.today)}
          sub={`Este mes: ${fmtUsd(com.month)}`}
          tone={com.today > 0 ? "win" : undefined}
          big
        />
        <StatCard
          label="Cuenta total"
          value={fmtUsd(latest?.total_usd)}
          sub={
            latest
              ? `Futuros ${fmtUsd(latest.futures_equity)} · Spot ${fmtUsd(latest.spot_value_usd)}`
              : "Sincroniza para ver tu cuenta"
          }
          tone="accent"
          big
        />
        <StatCard
          label="PnL trades este mes"
          value={fmtUsd(pnlThisMonth)}
          sub={`Histórico: ${fmtUsd(stats.pnl)} · Winrate ${fmtNum(stats.winrate, 1)}%`}
          tone={pnlThisMonth >= 0 ? "win" : "loss"}
          big
        />
      </div>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
          Evolución de la cuenta
        </h2>
        <EquityPanel data={snaps} />
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide">
            Comisiones de partner
          </h2>
          <Link href="/comisiones" className="flex items-center gap-1 text-xs text-accent">
            Ver todo <ArrowRight size={13} />
          </Link>
        </div>
        <CommissionsPanel data={comDays} />
      </section>

      <div className="grid grid-cols-2 gap-3 md:gap-4">
        <Link
          href="/trades"
          className="rounded-xl border border-borderc bg-surface p-4 hover:border-accent transition-colors"
        >
          <div className="text-sm font-semibold">Journal de trades</div>
          <div className="text-xs text-muted mt-1">
            {stats.n} trades · calendario, análisis y notas
          </div>
        </Link>
        <Link
          href="/comisiones"
          className="rounded-xl border border-borderc bg-surface p-4 hover:border-accent transition-colors"
        >
          <div className="text-sm font-semibold">Comisiones</div>
          <div className="text-xs text-muted mt-1">
            {fmtUsd(com.total)} histórico · objetivo y meses
          </div>
        </Link>
      </div>
    </div>
  );
}
