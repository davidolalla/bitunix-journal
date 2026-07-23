import { Download } from "lucide-react";
import SyncButton from "@/components/SyncButton";
import StatCard from "@/components/StatCard";
import { PnlChart } from "@/components/charts";
import NoteForm from "@/components/NoteForm";
import {
  tradeStats,
  pnlByDay,
  recentTrades,
  allNotes,
  noteCountsByTrade,
  statsBySymbol,
  statsBySide,
  riskMetrics,
} from "@/lib/queries";
import { fmtUsd, fmtDate, fmtNum, fmtDay } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function TradesPage() {
  const stats = tradeStats();
  const days = pnlByDay(90);
  const trades = recentTrades(100);
  const notes = allNotes(50);
  const notesByTrade = noteCountsByTrade();
  const bySymbol = statsBySymbol(8);
  const bySide = statsBySide();
  const risk = riskMetrics();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Journal de trades</h1>
          <p className="text-sm text-muted">Posiciones de futuros importadas de Bitunix</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export?tipo=trades"
            className="flex items-center gap-2 rounded-lg border border-borderc bg-surface px-3 py-2 text-sm text-muted hover:text-foreground hover:border-accent transition-colors"
          >
            <Download size={15} /> CSV
          </a>
          <SyncButton />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="PnL realizado"
          value={fmtUsd(stats.pnl)}
          sub={`Fees pagadas: ${fmtUsd(stats.fees)}`}
          tone={stats.pnl >= 0 ? "win" : "loss"}
        />
        <StatCard
          label="Winrate"
          value={`${fmtNum(stats.winrate, 1)}%`}
          sub={`${stats.wins}W / ${stats.losses}L de ${stats.n}`}
        />
        <StatCard
          label="Media ganadora"
          value={fmtUsd(stats.avg_win)}
          sub={`Media perdedora: ${fmtUsd(stats.avg_loss)}`}
          tone="win"
        />
        <StatCard
          label="Profit factor"
          value={stats.profitFactor !== null ? fmtNum(stats.profitFactor, 2) : "—"}
          sub={`Expectancy: ${fmtUsd(stats.expectancy)}/trade`}
        />
      </div>

      {stats.n > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Racha actual"
            value={
              risk.currentStreak === 0
                ? "—"
                : `${Math.abs(risk.currentStreak)} ${risk.currentStreak > 0 ? "ganados" : "perdidos"}`
            }
            tone={risk.currentStreak > 0 ? "win" : risk.currentStreak < 0 ? "loss" : undefined}
            sub={`Máx: ${risk.maxWinStreak} ganados / ${risk.maxLossStreak} perdidos`}
          />
          <StatCard
            label="Mejor día"
            value={risk.bestDay ? fmtUsd(risk.bestDay.pnl) : "—"}
            sub={risk.bestDay ? fmtDay(risk.bestDay.date) : undefined}
            tone="win"
          />
          <StatCard
            label="Peor día"
            value={risk.worstDay ? fmtUsd(risk.worstDay.pnl) : "—"}
            sub={risk.worstDay ? fmtDay(risk.worstDay.date) : undefined}
            tone="loss"
          />
          <StatCard
            label="Drawdown máximo"
            value={`${fmtNum(risk.maxDrawdownPct, 1)}%`}
            sub="Sobre la curva de equity diaria"
          />
        </div>
      )}

      <section className="rounded-xl border border-borderc bg-surface p-5">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
          PnL diario (90 días)
        </h2>
        {days.length > 0 ? (
          <PnlChart data={days} />
        ) : (
          <p className="text-sm text-muted py-10 text-center">Sin trades sincronizados todavía.</p>
        )}
      </section>

      {(bySymbol.length > 0 || bySide.length > 0) && (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide px-5 pt-5 pb-3">
              Por símbolo
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-y border-borderc">
                  <th className="px-5 py-2 font-medium">Símbolo</th>
                  <th className="px-5 py-2 font-medium text-right">Trades</th>
                  <th className="px-5 py-2 font-medium text-right">Winrate</th>
                  <th className="px-5 py-2 font-medium text-right">PnL</th>
                </tr>
              </thead>
              <tbody>
                {bySymbol.map((s) => (
                  <tr key={s.symbol} className="border-b border-borderc/50">
                    <td className="px-5 py-2 font-medium">{s.symbol}</td>
                    <td className="px-5 py-2 text-right tabular-nums text-muted">{s.n}</td>
                    <td className="px-5 py-2 text-right tabular-nums">
                      {s.wins + s.losses > 0 ? `${fmtNum((s.wins / (s.wins + s.losses)) * 100, 0)}%` : "—"}
                    </td>
                    <td
                      className={`px-5 py-2 text-right tabular-nums font-semibold ${
                        s.pnl >= 0 ? "text-win" : "text-loss"
                      }`}
                    >
                      {fmtUsd(s.pnl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide px-5 pt-5 pb-3">
              Long vs Short
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-y border-borderc">
                  <th className="px-5 py-2 font-medium">Lado</th>
                  <th className="px-5 py-2 font-medium text-right">Trades</th>
                  <th className="px-5 py-2 font-medium text-right">Winrate</th>
                  <th className="px-5 py-2 font-medium text-right">PnL</th>
                </tr>
              </thead>
              <tbody>
                {bySide.map((s) => (
                  <tr key={s.side} className="border-b border-borderc/50">
                    <td className="px-5 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                          s.side === "long" ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                        }`}
                      >
                        {s.side === "long" ? "LONG" : "SHORT"}
                      </span>
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-muted">{s.n}</td>
                    <td className="px-5 py-2 text-right tabular-nums">
                      {s.wins + s.losses > 0 ? `${fmtNum((s.wins / (s.wins + s.losses)) * 100, 0)}%` : "—"}
                    </td>
                    <td
                      className={`px-5 py-2 text-right tabular-nums font-semibold ${
                        s.pnl >= 0 ? "text-win" : "text-loss"
                      }`}
                    >
                      {fmtUsd(s.pnl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide px-5 pt-5 pb-3">
          Últimos trades
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-y border-borderc">
                <th className="px-4 py-2 font-medium">Cierre</th>
                <th className="px-4 py-2 font-medium">Símbolo</th>
                <th className="px-4 py-2 font-medium">Lado</th>
                <th className="px-4 py-2 font-medium text-right">Lev.</th>
                <th className="px-4 py-2 font-medium text-right">Entrada</th>
                <th className="px-4 py-2 font-medium text-right">Salida</th>
                <th className="px-4 py-2 font-medium text-right">PnL</th>
                <th className="px-4 py-2 font-medium text-right">Fees</th>
                <th className="px-4 py-2 font-medium text-center">Notas</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id} className="border-b border-borderc/50 hover:bg-surface-2">
                  <td className="px-4 py-2 text-muted whitespace-nowrap">{fmtDate(t.close_time)}</td>
                  <td className="px-4 py-2 font-medium">{t.symbol}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        t.side === "long" ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {t.side === "long" ? "LONG" : "SHORT"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted">
                    {t.leverage ? `${fmtNum(t.leverage, 0)}x` : "—"}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(t.entry_price, 6)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(t.close_price, 6)}</td>
                  <td
                    className={`px-4 py-2 text-right tabular-nums font-semibold ${
                      (t.realized_pnl ?? 0) >= 0 ? "text-win" : "text-loss"
                    }`}
                  >
                    {fmtUsd(t.realized_pnl)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted">{fmtUsd(t.fee)}</td>
                  <td className="px-4 py-2 text-center">
                    <NoteForm tradeId={t.id} count={notesByTrade.get(t.id) ?? 0} />
                  </td>
                </tr>
              ))}
              {trades.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-muted">
                    No hay trades sincronizados todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {notes.length > 0 && (
        <section className="rounded-xl border border-borderc bg-surface p-5">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
            Notas recientes
          </h2>
          <ul className="space-y-3">
            {notes.map((n) => (
              <li key={n.id} className="rounded-lg bg-surface-2 p-3 text-sm">
                <div className="text-xs text-muted mb-1">
                  {n.date}
                  {n.trade_id && <span className="ml-2 font-mono">trade {n.trade_id}</span>}
                  {n.tags && <span className="ml-2 text-accent">{n.tags}</span>}
                </div>
                {n.content}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
