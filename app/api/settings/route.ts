import { NextResponse } from "next/server";
import { getSetting, setSetting } from "@/lib/db";
import { lastSync } from "@/lib/queries";

export async function GET() {
  const [apiKey, apiSecret, monthlyGoal, sync] = await Promise.all([
    getSetting("api_key"),
    getSetting("api_secret"),
    getSetting("monthly_goal"),
    lastSync(),
  ]);
  return NextResponse.json({
    hasKeys: Boolean(apiKey && apiSecret),
    apiKeyMasked: apiKey ? apiKey.slice(0, 4) + "····" + apiKey.slice(-4) : null,
    monthlyGoal: Number(monthlyGoal ?? 0) || null,
    lastSync: sync ?? null,
  });
}

export async function POST(req: Request) {
  let body: { apiKey?: string; apiSecret?: string; monthlyGoal?: number | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Cuerpo inválido" }, { status: 400 });
  }

  const wantsKeys = body.apiKey !== undefined || body.apiSecret !== undefined;
  if (wantsKeys) {
    if (!body.apiKey?.trim() || !body.apiSecret?.trim()) {
      return NextResponse.json({ ok: false, message: "Faltan la clave o el secreto" }, { status: 400 });
    }
    await setSetting("api_key", body.apiKey.trim());
    await setSetting("api_secret", body.apiSecret.trim());
  }

  if (body.monthlyGoal !== undefined) {
    const goal = Number(body.monthlyGoal);
    await setSetting("monthly_goal", Number.isFinite(goal) && goal > 0 ? String(goal) : "");
  }

  return NextResponse.json({ ok: true });
}
