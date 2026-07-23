"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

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
      const data = await res.json();
      setError(!res.ok);
      setMsg(data.message ?? (res.ok ? "Sincronizado" : "Error"));
      if (res.ok) router.refresh();
    } catch (e) {
      setError(true);
      setMsg(e instanceof Error ? e.message : "Error de red");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {msg && (
        <span className={`text-xs max-w-md truncate ${error ? "text-loss" : "text-muted"}`} title={msg}>
          {msg}
        </span>
      )}
      <button
        onClick={sync}
        disabled={loading}
        className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50"
      >
        <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        {loading ? "Sincronizando…" : "Sincronizar"}
      </button>
    </div>
  );
}
