import { NextResponse } from "next/server";
import { runSync } from "@/lib/sync";

export async function POST() {
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
