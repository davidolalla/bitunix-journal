import { NextRequest, NextResponse } from "next/server";

// Protección de la app:
// - CSRF: las peticiones que mutan estado deben venir del propio origen; el
//   GET de /api/sync (cron) además rechaza peticiones cross-site de navegador.
// - Autenticación: si APP_PASSWORD está definida (modo nube), toda la app
//   exige una cookie de sesión "<exp>.<hmac>" firmada y no caducada; sin ella
//   se redirige a /login. El cron de Vercel entra en /api/sync con
//   "Authorization: Bearer CRON_SECRET".
// En modo local (sin APP_PASSWORD) no hay login.

const SESSION_COOKIE = "bj_session";
const LABEL = "bitunix-journal-session-v1";
const PUBLIC_PATHS = new Set([
  "/login",
  "/api/login",
  "/manifest.webmanifest",
  "/icon.png",
  "/apple-icon.png",
  "/favicon.ico",
]);

function hex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacHex(password: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/** Comparación sin fuga de timing: se comparan los SHA-256 de ambos valores. */
async function digestEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const ua = new Uint8Array(da);
  const ub = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

async function validSession(cookie: string, password: string): Promise<boolean> {
  const dot = cookie.indexOf(".");
  if (dot < 1) return false;
  const exp = Number(cookie.slice(0, dot));
  if (!Number.isInteger(exp) || exp < Date.now() / 1000) return false;
  const epoch = process.env.SESSION_EPOCH ?? "1";
  const key = process.env.AUTH_SECRET || password;
  const expected = await hmacHex(key, `${LABEL}|${epoch}|exp=${exp}`);
  return digestEqual(cookie.slice(dot + 1), expected);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // CSRF: en mutaciones, el Origin (si el navegador lo envía) debe coincidir con el Host
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    if (origin) {
      let originHost: string | null = null;
      try {
        originHost = new URL(origin).host;
      } catch {
        originHost = null;
      }
      if (!originHost || originHost !== req.headers.get("host")) {
        return new NextResponse("Origen no permitido", { status: 403 });
      }
    }
  }

  // El GET de /api/sync muta estado (sincroniza): rechaza peticiones
  // cross-site desde navegador (img/script/link con la cookie del usuario).
  if (pathname === "/api/sync" && req.method === "GET") {
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none") {
      return new NextResponse("Origen no permitido", { status: 403 });
    }
    if (!site) {
      // Navegadores antiguos sin Sec-Fetch-Site: cae al Referer
      const referer = req.headers.get("referer");
      if (referer) {
        try {
          if (new URL(referer).host !== req.headers.get("host")) {
            return new NextResponse("Origen no permitido", { status: 403 });
          }
        } catch {
          return new NextResponse("Origen no permitido", { status: 403 });
        }
      }
    }
  }

  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.VERCEL) {
      // En la nube NUNCA fail-open: sin contraseña configurada, la app no sirve nada.
      return new NextResponse(
        "APP_PASSWORD no está configurada. Añádela en las variables de entorno de Vercel.",
        { status: 503 }
      );
    }
    return NextResponse.next(); // modo local sin contraseña
  }

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  // Cron de Vercel (sincronización diaria automática)
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (
    pathname === "/api/sync" &&
    cronSecret &&
    auth &&
    (await digestEqual(auth, `Bearer ${cronSecret}`))
  ) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  if (cookie && (await validSession(cookie, password))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return new NextResponse("No autorizado", { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Todo excepto los assets estáticos de Next
  matcher: ["/((?!_next/static|_next/image).*)"],
};
