import crypto from "crypto";

export const SESSION_COOKIE = "bj_session";
export const SESSION_DAYS = 30;

const LABEL = "bitunix-journal-session-v1";

// Token de sesión: "<exp>.<hmac>" con exp en segundos unix. La firma cubre la
// expiración, username y un "epoch" opcional (env SESSION_EPOCH): cambiar el epoch
// invalida todas las sesiones. El middleware (edge) verifica el mismo esquema con Web Crypto.
export function sessionKey(username: string): string {
  return process.env.AUTH_SECRET || username;
}

export function sessionToken(username: string, exp: number): string {
  const epoch = process.env.SESSION_EPOCH ?? "1";
  const mac = crypto
    .createHmac("sha256", sessionKey(username))
    .update(`${LABEL}|${epoch}|${username}|exp=${exp}`)
    .digest("hex");
  return `${exp}.${mac}`;
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
