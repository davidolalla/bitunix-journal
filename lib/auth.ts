import crypto from "crypto";

export const SESSION_COOKIE = "bj_session";
export const SESSION_DAYS = 30;

const LABEL = "bitunix-journal-session-v1";

// Token de sesión: "<exp>.<hmac>" con exp en segundos unix. La firma cubre la
// expiración y un "epoch" opcional (env SESSION_EPOCH): cambiar el epoch
// invalida todas las sesiones sin tocar APP_PASSWORD. El middleware (edge)
// verifica el mismo esquema con Web Crypto.
// Clave HMAC: AUTH_SECRET si está definida (recomendado: así una cookie robada
// no permite fuerza bruta offline de la contraseña); si no, APP_PASSWORD.
export function sessionKey(password: string): string {
  return process.env.AUTH_SECRET || password;
}

export function sessionToken(password: string, exp: number): string {
  const epoch = process.env.SESSION_EPOCH ?? "1";
  const mac = crypto
    .createHmac("sha256", sessionKey(password))
    .update(`${LABEL}|${epoch}|exp=${exp}`)
    .digest("hex");
  return `${exp}.${mac}`;
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
