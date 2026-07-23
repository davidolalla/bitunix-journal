import { NextResponse } from "next/server";
import { get, run } from "@/lib/db";
import { sessionToken, safeEqual, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";

// Freno anti fuerza bruta con estado DURABLE (tabla en la base de datos, que
// comparten todas las instancias serverless): tras 5 fallos, backoff
// exponencial global hasta 15 minutos. App de un solo usuario: un lockout
// global no molesta al dueño más que unos segundos tras un ataque.
const FREE_FAILURES = 5;
const MAX_LOCK_MS = 15 * 60 * 1000;

async function getThrottle() {
  await run(
    `CREATE TABLE IF NOT EXISTS login_throttle (
       id INTEGER PRIMARY KEY CHECK (id = 1),
       failures INTEGER NOT NULL DEFAULT 0,
       last_fail_ms INTEGER NOT NULL DEFAULT 0
     )`
  );
  await run(`INSERT OR IGNORE INTO login_throttle (id) VALUES (1)`);
  return (await get<{ failures: number; last_fail_ms: number }>(
    `SELECT failures, last_fail_ms FROM login_throttle WHERE id = 1`
  ))!;
}

export async function POST(req: Request) {
  const expectedUsername = process.env.NEXT_PUBLIC_USERNAME;
  const expectedPassword = process.env.LOGIN_PASSWORD;
  if (!expectedUsername || !expectedPassword) {
    return NextResponse.json({ ok: false, message: "El login no está activado" }, { status: 400 });
  }

  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Cuerpo inválido" }, { status: 400 });
  }

  const throttle = await getThrottle();
  if (throttle.failures >= FREE_FAILURES) {
    const waitMs = Math.min(2 ** (throttle.failures - FREE_FAILURES) * 1000, MAX_LOCK_MS);
    if (Date.now() - throttle.last_fail_ms < waitMs) {
      return NextResponse.json(
        { ok: false, message: "Demasiados intentos. Espera un momento." },
        { status: 429 }
      );
    }
  }

  if (
    typeof body.username !== "string" ||
    typeof body.password !== "string" ||
    !safeEqual(body.username, expectedUsername) ||
    !safeEqual(body.password, expectedPassword)
  ) {
    await run(`UPDATE login_throttle SET failures = failures + 1, last_fail_ms = ? WHERE id = 1`, [
      Date.now(),
    ]);
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ ok: false, message: "Usuario o contraseña incorrectos" }, { status: 401 });
  }

  await run(`UPDATE login_throttle SET failures = 0 WHERE id = 1`);

  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 60 * 60;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, sessionToken(expectedUsername, exp), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return res;
}
