"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!username || !password) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message ?? `Error ${res.status}`);
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-xl border border-borderc bg-surface p-6 space-y-4"
      >
        <div className="text-center space-y-1">
          <div className="mx-auto w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center">
            <Lock size={18} className="text-accent" />
          </div>
          <h1 className="text-lg font-bold">
            <span className="text-accent">Bitunix</span> Journal
          </h1>
          <p className="text-sm text-muted">Acceso personal</p>
        </div>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Usuario"
          autoComplete="username"
          autoFocus
          className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base outline-none focus:border-accent"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          autoComplete="current-password"
          className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base outline-none focus:border-accent"
        />
        {error && <p className="text-sm text-loss">{error}</p>}
        <button
          type="submit"
          disabled={loading || !username || !password}
          className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
