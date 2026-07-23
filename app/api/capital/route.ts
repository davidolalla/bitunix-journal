import { NextResponse } from "next/server";
import { run, query } from "@/lib/db";
import crypto from "crypto";

export async function GET() {
  const deposits = await query<{ id: string; date: string; amount: number; description: string | null }>(
    `SELECT id, date, amount, description FROM capital_deposits ORDER BY date DESC LIMIT 100`
  );
  return NextResponse.json({ ok: true, deposits });
}

export async function POST(req: Request) {
  let body: { date?: string; amount?: number; description?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Cuerpo inválido" }, { status: 400 });
  }

  const date = body.date?.trim();
  const amount = body.amount;
  const description = body.description?.trim();

  if (!date || !amount || amount <= 0) {
    return NextResponse.json(
      { ok: false, message: "Fecha y cantidad requeridas (cantidad > 0)" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  await run(
    `INSERT INTO capital_deposits (id, date, amount, description) VALUES (?, ?, ?, ?)`,
    [id, date, amount, description || null]
  );

  return NextResponse.json({ ok: true, message: "Ingreso registrado" });
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, message: "ID requerido" }, { status: 400 });
  }
  await run(`DELETE FROM capital_deposits WHERE id = ?`, [id]);
  return NextResponse.json({ ok: true, message: "Ingreso eliminado" });
}
