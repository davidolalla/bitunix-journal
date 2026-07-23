import { NextResponse } from "next/server";
import db from "@/lib/db";

function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const escape = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.join(";")];
  for (const row of rows) {
    lines.push(columns.map((c) => escape(row[c])).join(";"));
  }
  return lines.join("\n");
}

export async function GET(req: Request) {
  const tipo = new URL(req.url).searchParams.get("tipo");

  let csv: string;
  let filename: string;
  if (tipo === "comisiones") {
    const rows = db
      .prepare(`SELECT date, ts, coin, amount, usd_value, type FROM commissions ORDER BY ts ASC`)
      .all() as Record<string, unknown>[];
    csv = toCsv(rows, ["date", "ts", "coin", "amount", "usd_value", "type"]);
    filename = "comisiones-bitunix.csv";
  } else if (tipo === "trades") {
    const rows = db
      .prepare(
        `SELECT date, symbol, side, qty, entry_price, close_price, realized_pnl, fee, funding, leverage, open_time, close_time
         FROM trades ORDER BY close_time ASC`
      )
      .all() as Record<string, unknown>[];
    csv = toCsv(rows, [
      "date", "symbol", "side", "qty", "entry_price", "close_price",
      "realized_pnl", "fee", "funding", "leverage", "open_time", "close_time",
    ]);
    filename = "trades-bitunix.csv";
  } else {
    return NextResponse.json({ ok: false, message: "tipo debe ser 'trades' o 'comisiones'" }, { status: 400 });
  }

  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
