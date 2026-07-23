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
    const apiKey = body.apiKey?.trim() ?? "";
    const apiSecret = body.apiSecret?.trim() ?? "";
    if (!apiKey || !apiSecret) {
      return NextResponse.json({ ok: false, message: "Faltan la clave o el secreto" }, { status: 400 });
    }
    if (/\s/.test(apiKey) || /\s/.test(apiSecret)) {
      return NextResponse.json(
        { ok: false, message: "La clave o el secreto contienen espacios o saltos de línea. Cópialos de nuevo." },
        { status: 400 }
      );
    }
    await setSetting("api_key", apiKey);
    await setSetting("api_secret", apiSecret);
  }

  if (body.monthlyGoal !== undefined) {
    if (body.monthlyGoal === null) {
      await setSetting("monthly_goal", "");
    } else {
      const goal = Number(body.monthlyGoal);
      if (!Number.isFinite(goal) || goal <= 0) {
        return NextResponse.json(
          { ok: false, message: "El objetivo debe ser un número mayor que 0" },
          { status: 400 }
        );
      }
      await setSetting("monthly_goal", String(goal));
    }
  }

  return NextResponse.json({ ok: true });
}
