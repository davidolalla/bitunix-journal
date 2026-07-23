import { Download } from "lucide-react";
import SyncButton from "@/components/SyncButton";
import StatCard from "@/components/StatCard";
import NoteForm from "@/components/NoteForm";
import {
  PnlCalendar,
  CumulativePnl,
  PnlHistogram,
  TimePerf,
  DurationPerf,
  FeesFunding,
  WinLossDonut,
  CatBars,
} from "@/components/analytics";
import {
  tradeStats,
  pnlByDay,
  recentTrades,
  tradesForAnalysis,
  allNotes,
  noteCountsByTrade,
  statsBySymbol,
  statsBySide,
  riskMetrics,
} from "@/lib/queries";
import { fmtUsd, fmtDate, fmtNum, fmtDay } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TradesPage() {
  const [stats, byDay, trades, analysis, notes, notesByTrade, bySymbol, bySide, risk] =
    await Promise.all([
      tradeStats(),
      pnlByDay(),
      recentTrades(60),
      tradesForAnalysis(),
      allNotes(30),
      noteCountsByTrade(),
      statsBySymbol(8),
      statsBySide(),
      riskMetrics(),
    ]);

  const winratePct = (r: { wins: number; losses: number }) =>
    r.wins + r.losses > 0 ? Math.round((r.wins / (r.wins + r.losses)) * 100) : 0;

  return (
    <div className="space-y-5 md:space-y-6">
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

      {/* Esencial */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label="PnL realizado"
          value={fmtUsd(stats.pnl)}
          sub={`Fees: ${fmtUsd(stats.fees)}`}
          tone={stats.pnl >= 0 ? "win" : "loss"}
          big
        />
        <StatCard
          label="Winrate"
          value={`${fmtNum(stats.winrate, 1)}%`}
          sub={`${stats.wins}W / ${stats.losses}L de ${stats.n}`}
          big
        />
        <StatCard
          label="Profit factor"
          value={stats.profitFactor !== null ? fmtNum(stats.profitFactor, 2) : "—"}
          sub={`Expectancy: ${fmtUsd(stats.expectancy)}/trade`}
        />
        <StatCard
          label="Drawdown máximo"
          value={`${fmtNum(risk.maxDrawdownPct, 1)}%`}
          sub={
            risk.currentStreak === 0
              ? "Sin racha activa"
              : `Racha: ${Math.abs(risk.currentStreak)} ${
                  Math.abs(risk.currentStreak) === 1
                    ? risk.currentStreak > 0
                      ? "ganado"
                      : "perdido"
                    : risk.currentStreak > 0
                    ? "ganados"
                    : "perdidos"
                }`
          }
        />
      </div>

      {/* Calendario mensual de PnL */}
      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
          Calendario de PnL
        </h2>
        <PnlCalendar byDay={byDay} />
      </section>

      {/* Análisis en profundidad */}
      <div className="grid lg:grid-cols-2 gap-4 md:gap-6">
        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            PnL acumulado por trade
          </h2>
          <CumulativePnl trades={analysis} />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Ganadoras vs perdedoras
          </h2>
          <WinLossDonut
            wins={stats.wins}
            losses={stats.losses}
            avgWin={stats.avg_win}
            avgLoss={stats.avg_loss}
            maxWinStreak={risk.maxWinStreak}
            maxLossStreak={risk.maxLossStreak}
          />
          <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
            <div className="rounded-lg bg-surface-2 p-3">
              <div className="text-[11px] text-muted">Mejor día</div>
              <div className="font-semibold text-win tabular-nums">
                {risk.bestDay ? fmtUsd(risk.bestDay.pnl) : "—"}
              </div>
              {risk.bestDay && <div className="text-[10px] text-muted">{fmtDay(risk.bestDay.date)}</div>}
            </div>
            <div className="rounded-lg bg-surface-2 p-3">
              <div className="text-[11px] text-muted">Peor día</div>
              <div className="font-semibold text-loss tabular-nums">
                {risk.worstDay ? fmtUsd(risk.worstDay.pnl) : "—"}
              </div>
              {risk.worstDay && <div className="text-[10px] text-muted">{fmtDay(risk.worstDay.date)}</div>}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Rendimiento por horario
          </h2>
          <TimePerf trades={analysis} />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Distribución del PnL por trade
          </h2>
          <PnlHistogram trades={analysis} />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Duración vs resultado
          </h2>
          <DurationPerf trades={analysis} />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Fees y funding por mes
          </h2>
          <FeesFunding trades={analysis} />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Por símbolo
          </h2>
          <CatBars
            rows={bySymbol.map((s) => ({
              label: s.symbol,
              pnl: s.pnl,
              sub: `${s.n} ${s.n === 1 ? "trade" : "trades"} · ${winratePct(s)}% WR`,
            }))}
          />
        </section>

        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
            Long vs Short
          </h2>
          <CatBars
            rows={bySide.map((s) => ({
              label: s.side === "long" ? "LONG" : "SHORT",
              pnl: s.pnl,
              sub: `${s.n} ${s.n === 1 ? "trade" : "trades"} · ${winratePct(s)}% WR`,
            }))}
          />
        </section>
      </div>

      {/* Últimos trades: tarjetas en móvil, tabla en escritorio */}
      <section className="rounded-xl border border-borderc bg-surface overflow-hidden">
        <h2 className="text-xs font-semibold text-muted uppercase tracking-wide px-4 md:px-5 pt-4 md:pt-5 pb-3">
          Últimos trades
        </h2>
        <ul className="md:hidden divide-y divide-borderc/50">
          {trades.map((t) => (
            <li key={t.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold truncate">{t.symbol}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                      t.side === "long" ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                    }`}
                  >
                    {t.side === "long" ? "LONG" : "SHORT"}
                    {t.leverage ? ` ${fmtNum(t.leverage, 0)}x` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`font-bold tabular-nums ${
                      (t.realized_pnl ?? 0) >= 0 ? "text-win" : "text-loss"
                    }`}
                  >
                    {(t.realized_pnl ?? 0) >= 0 ? "+" : ""}
                    {fmtUsd(t.realized_pnl)}
                  </span>
                  <NoteForm tradeId={t.id} count={notesByTrade.get(t.id) ?? 0} />
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-muted tabular-nums">
                <span>
                  {fmtNum(t.entry_price, 6)} → {fmtNum(t.close_price, 6)}
                </span>
                <span>{fmtDate(t.close_time)}</span>
              </div>
            </li>
          ))}
          {trades.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-muted">
              No hay trades sincronizados todavía.
            </li>
          )}
        </ul>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-y border-borderc">
                <th className="px-4 py-2.5 font-medium">Cierre</th>
                <th className="px-4 py-2.5 font-medium">Símbolo</th>
                <th className="px-4 py-2.5 font-medium">Lado</th>
                <th className="px-4 py-2.5 font-medium text-right">Lev.</th>
                <th className="px-4 py-2.5 font-medium text-right">Entrada</th>
                <th className="px-4 py-2.5 font-medium text-right">Salida</th>
                <th className="px-4 py-2.5 font-medium text-right">PnL</th>
                <th className="px-4 py-2.5 font-medium text-right">Fees</th>
                <th className="px-4 py-2.5 font-medium text-center">Notas</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id} className="border-b border-borderc/50 hover:bg-surface-2">
                  <td className="px-4 py-2.5 text-muted whitespace-nowrap">{fmtDate(t.close_time)}</td>
                  <td className="px-4 py-2.5 font-medium">{t.symbol}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        t.side === "long" ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {t.side === "long" ? "LONG" : "SHORT"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted">
                    {t.leverage ? `${fmtNum(t.leverage, 0)}x` : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmtNum(t.entry_price, 6)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmtNum(t.close_price, 6)}</td>
                  <td
                    className={`px-4 py-2.5 text-right tabular-nums font-semibold ${
                      (t.realized_pnl ?? 0) >= 0 ? "text-win" : "text-loss"
                    }`}
                  >
                    {fmtUsd(t.realized_pnl)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted">{fmtUsd(t.fee)}</td>
                  <td className="px-4 py-2.5 text-center">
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
        <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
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
