import { NextResponse } from "next/server";
import { getSetting, setSetting } from "@/lib/db";
import { lastSync } from "@/lib/queries";

export async function GET() {
  const apiKey = getSetting("api_key");
  return NextResponse.json({
    hasKeys: Boolean(apiKey && getSetting("api_secret")),
    apiKeyMasked: apiKey ? apiKey.slice(0, 4) + "····" + apiKey.slice(-4) : null,
    monthlyGoal: Number(getSetting("monthly_goal") ?? 0) || null,
    lastSync: lastSync() ?? null,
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
    setSetting("api_key", body.apiKey.trim());
    setSetting("api_secret", body.apiSecret.trim());
  }

  if (body.monthlyGoal !== undefined) {
    const goal = Number(body.monthlyGoal);
    setSetting("monthly_goal", Number.isFinite(goal) && goal > 0 ? String(goal) : "");
  }

  return NextResponse.json({ ok: true });
}
