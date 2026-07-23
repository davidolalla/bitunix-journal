import { createClient, type Client, type InValue } from "@libsql/client";
import path from "path";
import fs from "fs";

// Dos modos con el mismo driver:
// - Nube: TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN) apuntando a una base libSQL.
// - Local: sin esas variables, fichero SQLite en data/journal.db.

let client: Client | null = null;
let schemaReady: Promise<void> | null = null;

function getClient(): Client {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  } else {
    if (process.env.VERCEL) {
      // Sin base de datos en la nube, el fichero local caería en un FS efímero
      // y los datos se perderían en silencio: mejor fallar claramente.
      throw new Error(
        "Falta TURSO_DATABASE_URL en producción. Configura la base de datos en las variables de entorno de Vercel."
      );
    }
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    client = createClient({ url: "file:" + path.join(dataDir, "journal.db") });
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  // Ingresos de comisiones de partner (créditos en spot)
  `CREATE TABLE IF NOT EXISTS commissions (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    ts INTEGER NOT NULL,
    coin TEXT NOT NULL,
    amount REAL NOT NULL,
    usd_value REAL,
    type TEXT,
    raw TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_commissions_date ON commissions(date)`,
  // Trades de futuros importados
  `CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    side TEXT,
    qty REAL,
    entry_price REAL,
    close_price REAL,
    realized_pnl REAL,
    fee REAL,
    funding REAL,
    leverage REAL,
    open_time INTEGER,
    close_time INTEGER,
    date TEXT,
    raw TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_trades_date ON trades(date)`,
  // Snapshot diario de la cuenta
  `CREATE TABLE IF NOT EXISTS snapshots (
    date TEXT PRIMARY KEY,
    ts INTEGER NOT NULL,
    futures_equity REAL,
    spot_value_usd REAL,
    total_usd REAL,
    raw TEXT
  )`,
  // Notas de journal
  `CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trade_id TEXT,
    date TEXT NOT NULL,
    content TEXT NOT NULL,
    tags TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sync_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts INTEGER NOT NULL,
    ok INTEGER NOT NULL,
    message TEXT
  )`,
  // Ingresos de capital manual (depósitos, inyecciones)
  `CREATE TABLE IF NOT EXISTS capital_deposits (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    amount REAL NOT NULL,
    description TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_capital_deposits_date ON capital_deposits(date)`,
];

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getClient()
      .batch(SCHEMA, "write")
      .then(() => undefined)
      .catch((e) => {
        schemaReady = null; // permite reintentar en la siguiente petición
        throw e;
      });
  }
  return schemaReady;
}

export type Args = InValue[];

/** SELECT que devuelve todas las filas (como objetos planos, no Row de libsql:
 *  React no permite pasar objetos con prototipo de server a client components). */
export async function query<T>(sql: string, args: Args = []): Promise<T[]> {
  await ensureSchema();
  const res = await getClient().execute({ sql, args });
  const cols = res.columns;
  return res.rows.map((row) =>
    Object.fromEntries(cols.map((c, i) => [c, row[i]]))
  ) as T[];
}

/** SELECT que devuelve la primera fila (o undefined) */
export async function get<T>(sql: string, args: Args = []): Promise<T | undefined> {
  const rows = await query<T>(sql, args);
  return rows[0];
}

/** INSERT/UPDATE/DELETE; devuelve el nº de filas afectadas */
export async function run(sql: string, args: Args = []): Promise<{ changes: number }> {
  await ensureSchema();
  const res = await getClient().execute({ sql, args });
  return { changes: res.rowsAffected };
}

/** Lote de escrituras en una sola transacción y un solo round-trip a la base
 *  (imprescindible con Turso remoto: una petición por fila mataría el sync). */
export async function batchRun(
  stmts: { sql: string; args: Args }[]
): Promise<{ changes: number }> {
  if (stmts.length === 0) return { changes: 0 };
  await ensureSchema();
  const results = await getClient().batch(stmts, "write");
  return { changes: results.reduce((a, r) => a + r.rowsAffected, 0) };
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, value]
  );
}
