"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

function fallbackMessage(status: number): string {
  if (status === 401) return "Sesión caducada: recarga la página y vuelve a entrar.";
  if (status === 403) return "Petición bloqueada por seguridad. Recarga la página.";
  if (status === 429) return "Demasiadas peticiones. Espera un momento.";
  if (status === 504) return "La sincronización tardó demasiado. Vuelve a intentarlo: continuará donde se quedó.";
  return `Error del servidor (${status}). Vuelve a intentarlo.`;
}

export default function SyncButton() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const router = useRouter();

  async function sync() {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; message?: string }
        | null;
      const failed = !res.ok || data?.ok === false;
      setError(failed);
      setMsg(data?.message ?? (failed ? fallbackMessage(res.status) : "Sincronizado"));
      if (res.ok) router.refresh();
    } catch (e) {
      setError(true);
      setMsg(e instanceof Error ? `Error de red: ${e.message}` : "Error de red");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3 min-w-0">
      {msg && (
        <span
          className={`text-xs max-w-[16rem] md:max-w-md truncate ${error ? "text-loss" : "text-muted"}`}
          title={msg}
        >
          {msg}
        </span>
      )}
      <button
        onClick={sync}
        disabled={loading}
        className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50 shrink-0"
      >
        <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        {loading ? "Sincronizando…" : "Sincronizar"}
      </button>
    </div>
  );
}
