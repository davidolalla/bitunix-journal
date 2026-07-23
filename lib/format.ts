// La zona horaria del usuario se fija explícitamente: en la nube (Vercel) el
// servidor corre en UTC y "localtime" daría el día equivocado por la noche.
export const USER_TZ = "Europe/Madrid";

/** Día YYYY-MM-DD en la zona horaria del usuario. */
export function localDay(ts: number | Date = new Date()) {
  return new Date(ts).toLocaleDateString("sv-SE", { timeZone: USER_TZ });
}

/** Día YYYY-MM-DD de hace N días (zona del usuario). */
export function daysAgo(n: number) {
  return localDay(Date.now() - n * 24 * 60 * 60 * 1000);
}

/** Primer día del mes actual, YYYY-MM-01 (zona del usuario). */
export function monthStart() {
  return localDay().slice(0, 8) + "01";
}

export function fmtUsd(n: number | null | undefined, digits = 2) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString("es-ES", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }) + " $";
}

export function fmtNum(n: number | null | undefined, digits = 2) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function fmtDate(ts: number | null | undefined) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("es-ES", {
    timeZone: USER_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtDay(date: string) {
  const d = new Date(date + "T00:00:00");
  return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}
