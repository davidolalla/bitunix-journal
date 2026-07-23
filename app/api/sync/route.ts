import { NextResponse } from "next/server";
import { runSync } from "@/lib/sync";

// La primera sincronización pagina un año de ledger + todo el histórico de
// posiciones: darle margen por encima de los 10s por defecto del plan Hobby.
export const maxDuration = 60;

async function handle() {
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}

export async function POST() {
  return handle();
}

// GET: lo usa el cron diario de Vercel (autorizado en el middleware con
// "Authorization: Bearer CRON_SECRET"); también sirve para sincronizar
// visitando /api/sync con la sesión iniciada.
export async function GET() {
  return handle();
}
