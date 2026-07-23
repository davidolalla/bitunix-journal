import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, "journal.db"));
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Ingresos de comisiones de partner (créditos en spot)
CREATE TABLE IF NOT EXISTS commissions (
  id TEXT PRIMARY KEY,          -- id único del registro en Bitunix
  date TEXT NOT NULL,           -- YYYY-MM-DD (día del abono)
  ts INTEGER NOT NULL,          -- timestamp ms
  coin TEXT NOT NULL,
  amount REAL NOT NULL,
  usd_value REAL,               -- valor USD estimado en el momento del sync
  type TEXT,                    -- tipo de transacción reportado por Bitunix
  raw TEXT                      -- JSON original por si acaso
);
CREATE INDEX IF NOT EXISTS idx_commissions_date ON commissions(date);

-- Trades de futuros importados
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  side TEXT,                    -- long / short
  qty REAL,
  entry_price REAL,
  close_price REAL,
  realized_pnl REAL,
  fee REAL,
  funding REAL,
  leverage REAL,
  open_time INTEGER,
  close_time INTEGER,
  date TEXT,                    -- YYYY-MM-DD del cierre
  raw TEXT
);
CREATE INDEX IF NOT EXISTS idx_trades_date ON trades(date);

-- Snapshot diario de la cuenta (se guarda en cada sync, 1 por día)
CREATE TABLE IF NOT EXISTS snapshots (
  date TEXT PRIMARY KEY,        -- YYYY-MM-DD
  ts INTEGER NOT NULL,
  futures_equity REAL,          -- equity total de la cuenta de futuros (USDT)
  spot_value_usd REAL,          -- valor total de la cuenta spot en USD
  total_usd REAL,
  raw TEXT
);

-- Notas de journal (por trade o por día)
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trade_id TEXT,                -- opcional: ligada a un trade
  date TEXT NOT NULL,
  content TEXT NOT NULL,
  tags TEXT,                    -- separadas por comas
  created_at INTEGER NOT NULL
);

-- Log de sincronizaciones
CREATE TABLE IF NOT EXISTS sync_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  ok INTEGER NOT NULL,
  message TEXT
);
`);

export default db;

export function getSetting(key: string): string | null {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}
