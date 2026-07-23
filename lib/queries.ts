import db from "./db";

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

// Las fechas (columna date) se guardan en día LOCAL del servidor, por lo que
// todas las comparaciones con date('now') usan el modificador 'localtime'.
// En las sumas solo cuentan los abonos valorados en USD (usd_value): las
// monedas no estables se muestran en las tablas pero no se suman a 1:1.

// ---- Comisiones ----

export function commissionsByDay(days = 90) {
  return db
    .prepare(
      `SELECT date, SUM(COALESCE(usd_value, 0)) AS usd, COUNT(*) AS n
       FROM commissions
       WHERE date >= date('now', 'localtime', ?)
       GROUP BY date ORDER BY date ASC`
    )
    .all(`-${days} days`) as { date: string; usd: number; n: number }[];
}

export function commissionTotals() {
  const today = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date = date('now', 'localtime')`
    )
    .get() as { usd: number };
  const week = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date >= date('now', 'localtime', '-7 days')`
    )
    .get() as { usd: number };
  const month = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd FROM commissions WHERE date >= date('now', 'localtime', 'start of month')`
    )
    .get() as { usd: number };
  const total = db
    .prepare(
      `SELECT COALESCE(SUM(COALESCE(usd_value, 0)), 0) AS usd, COUNT(*) AS n FROM commissions`
    )
    .get() as { usd: number; n: number };
  return { today: today.usd, week: week.usd, month: month.usd, total: total.usd, count: total.n };
}

export function recentCommissions(limit = 50) {
  return db
    .prepare(`SELECT * FROM commissions ORDER BY ts DESC LIMIT ?`)
    .all(limit) as CommissionRow[];
}

/** Resumen mensual de comisiones (últimos N meses) con variación vs mes anterior */
export function monthlyCommissions(months = 12) {
  const rows = db
    .prepare(
      `SELECT strftime('%Y-%m', date) AS month,
              SUM(COALESCE(usd_value, 0)) AS usd,
              COUNT(*) AS n
       FROM commissions
       GROUP BY month ORDER BY month DESC LIMIT ?`
    )
    .all(months) as { month: string; usd: number; n: number }[];
  return rows.map((r, i) => {
    const prev = rows[i + 1];
    const change = prev && prev.usd > 0 ? ((r.usd - prev.usd) / prev.usd) * 100 : null;
    return { ...r, change };
  });
}

// ---- Trades ----

export function recentTrades(limit = 100) {
  return db
    .prepare(`SELECT * FROM trades ORDER BY close_time DESC LIMIT ?`)
    .all(limit) as TradeRow[];
}

export function tradeStats() {
  const r = db
    .prepare(
      `SELECT COUNT(*) AS n,
              COALESCE(SUM(realized_pnl), 0) AS pnl,
              COALESCE(SUM(fee), 0) AS fees,
              COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
              COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses,
              COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN realized_pnl ELSE 0 END), 0) AS gross_win,
              COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN realized_pnl ELSE 0 END), 0) AS gross_loss
       FROM trades`
    )
    .get() as {
    n: number;
    pnl: number;
    fees: number;
    wins: number;
    losses: number;
    gross_win: number;
    gross_loss: number;
  };
  const winrate = r.wins + r.losses > 0 ? (r.wins / (r.wins + r.losses)) * 100 : 0;
  const avg_win = r.wins > 0 ? r.gross_win / r.wins : 0;
  const avg_loss = r.losses > 0 ? r.gross_loss / r.losses : 0;
  const profitFactor = r.gross_loss !== 0 ? r.gross_win / Math.abs(r.gross_loss) : null;
  // Expectancy: lo que se espera ganar de media por trade
  const expectancy = r.n > 0 ? r.pnl / r.n : 0;
  return { ...r, winrate, avg_win, avg_loss, profitFactor, expectancy };
}

export function pnlByDay(days = 90) {
  return db
    .prepare(
      `SELECT date, SUM(realized_pnl) AS pnl, COUNT(*) AS n
       FROM trades
       WHERE date IS NOT NULL AND date >= date('now', 'localtime', ?)
       GROUP BY date ORDER BY date ASC`
    )
    .all(`-${days} days`) as { date: string; pnl: number; n: number }[];
}

/** Rendimiento agregado por símbolo (ordenado por nº de trades) */
export function statsBySymbol(limit = 10) {
  return db
    .prepare(
      `SELECT symbol,
              COUNT(*) AS n,
              COALESCE(SUM(realized_pnl), 0) AS pnl,
              COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
              COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses
       FROM trades GROUP BY symbol ORDER BY n DESC LIMIT ?`
    )
    .all(limit) as { symbol: string; n: number; pnl: number; wins: number; losses: number }[];
}

/** Rendimiento long vs short */
export function statsBySide() {
  return db
    .prepare(
      `SELECT side,
              COUNT(*) AS n,
              COALESCE(SUM(realized_pnl), 0) AS pnl,
              COALESCE(SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END), 0) AS wins,
              COALESCE(SUM(CASE WHEN realized_pnl < 0 THEN 1 ELSE 0 END), 0) AS losses
       FROM trades WHERE side IS NOT NULL GROUP BY side`
    )
    .all() as { side: string; n: number; pnl: number; wins: number; losses: number }[];
}

/** Métricas de riesgo: rachas, mejor/peor día y drawdown máximo de la cuenta */
export function riskMetrics() {
  const pnls = db
    .prepare(
      `SELECT realized_pnl FROM trades WHERE realized_pnl IS NOT NULL ORDER BY close_time ASC`
    )
    .all() as { realized_pnl: number }[];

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

  const bestDay = db
    .prepare(
      `SELECT date, SUM(realized_pnl) AS pnl FROM trades WHERE date IS NOT NULL
       GROUP BY date ORDER BY pnl DESC LIMIT 1`
    )
    .get() as { date: string; pnl: number } | undefined;
  const worstDay = db
    .prepare(
      `SELECT date, SUM(realized_pnl) AS pnl FROM trades WHERE date IS NOT NULL
       GROUP BY date ORDER BY pnl ASC LIMIT 1`
    )
    .get() as { date: string; pnl: number } | undefined;

  // Drawdown máximo sobre la curva de equity (snapshots diarios)
  const snaps = db
    .prepare(`SELECT total_usd FROM snapshots WHERE total_usd IS NOT NULL ORDER BY date ASC`)
    .all() as { total_usd: number }[];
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
    bestDay: bestDay?.pnl !== undefined ? bestDay : null,
    worstDay: worstDay?.pnl !== undefined ? worstDay : null,
    maxDrawdownPct,
  };
}

// ---- Snapshots (curva de equity) ----

export function snapshots(days = 365) {
  return db
    .prepare(
      `SELECT * FROM snapshots WHERE date >= date('now', 'localtime', ?) ORDER BY date ASC`
    )
    .all(`-${days} days`) as SnapshotRow[];
}

export function latestSnapshot() {
  return db
    .prepare(`SELECT * FROM snapshots ORDER BY date DESC LIMIT 1`)
    .get() as SnapshotRow | undefined;
}

// ---- Notas ----

export function notesForTrade(tradeId: string) {
  return db
    .prepare(`SELECT * FROM notes WHERE trade_id = ? ORDER BY created_at DESC`)
    .all(tradeId) as NoteRow[];
}

export function allNotes(limit = 100) {
  return db
    .prepare(`SELECT * FROM notes ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as NoteRow[];
}

/** Nº de notas por trade (sobre TODAS las notas, no solo las recientes) */
export function noteCountsByTrade() {
  const rows = db
    .prepare(
      `SELECT trade_id, COUNT(*) AS n FROM notes WHERE trade_id IS NOT NULL GROUP BY trade_id`
    )
    .all() as { trade_id: string; n: number }[];
  return new Map(rows.map((r) => [r.trade_id, r.n]));
}

export function addNote(note: { trade_id?: string | null; date: string; content: string; tags?: string | null }) {
  return db
    .prepare(
      `INSERT INTO notes (trade_id, date, content, tags, created_at) VALUES (?, ?, ?, ?, ?)`
    )
    .run(note.trade_id ?? null, note.date, note.content, note.tags ?? null, Date.now());
}

export function deleteNote(id: number) {
  return db.prepare(`DELETE FROM notes WHERE id = ?`).run(id);
}

// ---- Sync log ----

export function lastSync() {
  return db
    .prepare(`SELECT * FROM sync_log ORDER BY ts DESC LIMIT 1`)
    .get() as { id: number; ts: number; ok: number; message: string | null } | undefined;
}

export function logSync(ok: boolean, message: string) {
  db.prepare(`INSERT INTO sync_log (ts, ok, message) VALUES (?, ?, ?)`).run(
    Date.now(),
    ok ? 1 : 0,
    message
  );
}
