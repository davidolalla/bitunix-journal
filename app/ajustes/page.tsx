"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Target } from "lucide-react";

type Status = {
  hasKeys: boolean;
  apiKeyMasked: string | null;
  monthlyGoal: number | null;
  lastSync: { ts: number; ok: number; message: string | null } | null;
};

export default function AjustesPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [goal, setGoal] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [goalMsg, setGoalMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function loadStatus() {
    fetch("/api/settings")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((s: Status) => {
        setStatus(s);
        setLoadError(false);
        if (s.monthlyGoal) setGoal(String(s.monthlyGoal));
      })
      .catch(() => setLoadError(true));
  }

  useEffect(loadStatus, []);

  async function saveKeys() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, apiSecret }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? `Error ${res.status}`);
      setMsg("Claves guardadas. Ya puedes sincronizar desde el Dashboard.");
      setApiKey("");
      setApiSecret("");
      loadStatus();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error de red al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function saveGoal() {
    setGoalMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlyGoal: goal.trim() ? Number(goal) : null }),
      });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      setGoalMsg("Objetivo guardado.");
      loadStatus();
    } catch (e) {
      setGoalMsg(e instanceof Error ? e.message : "Error de red al guardar");
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Ajustes</h1>
        <p className="text-sm text-muted">Conexión con la API de Bitunix</p>
      </div>

      <section className="rounded-xl border border-borderc bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm">
          <KeyRound size={16} className="text-accent" />
          {loadError ? (
            <span className="text-loss">
              No se pudo cargar el estado.{" "}
              <button onClick={loadStatus} className="underline">
                Reintentar
              </button>
            </span>
          ) : status === null ? (
            <span className="text-muted">Cargando…</span>
          ) : status.hasKeys ? (
            <span>
              Claves configuradas: <span className="font-mono">{status.apiKeyMasked}</span>
            </span>
          ) : (
            <span className="text-muted">Todavía no has guardado tus claves API.</span>
          )}
        </div>

        <div className="space-y-2">
          <input
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="API Key"
            autoComplete="off"
            className="w-full rounded-lg border border-borderc bg-surface-2 p-2.5 text-sm font-mono outline-none focus:border-accent"
          />
          <input
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
            placeholder="API Secret"
            type="password"
            autoComplete="off"
            className="w-full rounded-lg border border-borderc bg-surface-2 p-2.5 text-sm font-mono outline-none focus:border-accent"
          />
          <button
            onClick={saveKeys}
            disabled={saving || !apiKey.trim() || !apiSecret.trim()}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50"
          >
            {saving ? "Guardando…" : "Guardar claves"}
          </button>
          {msg && <p className="text-sm text-muted">{msg}</p>}
        </div>
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Target size={16} className="text-accent" /> Objetivo mensual de comisiones
        </div>
        <p className="text-sm text-muted">
          Si fijas un objetivo (en USD), la página de Comisiones te mostrará el progreso del mes y
          el ritmo proyectado. Déjalo vacío para desactivarlo.
        </p>
        <div className="flex gap-2">
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Ej: 1500"
            inputMode="decimal"
            className="w-40 rounded-lg border border-borderc bg-surface-2 p-2.5 text-sm outline-none focus:border-accent"
          />
          <button
            onClick={saveGoal}
            className="rounded-lg bg-surface-2 border border-borderc px-4 py-2 text-sm font-semibold hover:border-accent transition-colors"
          >
            Guardar objetivo
          </button>
        </div>
        {goalMsg && <p className="text-sm text-muted">{goalMsg}</p>}
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-5 text-sm space-y-2">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldCheck size={16} className="text-accent" /> Cómo crear la clave API en Bitunix
        </div>
        <ol className="list-decimal ml-5 space-y-1 text-muted">
          <li>Entra en Bitunix → perfil → <b>API Management</b> → Create API.</li>
          <li>
            Dale permisos de <b>solo lectura</b> (read-only): esta app solo consulta datos, nunca
            opera ni retira.
          </li>
          <li>La lista blanca de IPs es opcional; puedes dejarla vacía.</li>
          <li>Pega aquí la API Key y el Secret. Se guardan únicamente en tu ordenador (SQLite local en <span className="font-mono">data/journal.db</span>).</li>
        </ol>
        <p className="text-muted pt-1">
          Al sincronizar se descargan: equity de futuros, balances spot, historial de posiciones
          cerradas y los abonos de comisiones de referidos (tipo <span className="font-mono">REFERRAL_COMMISSION</span>).
        </p>
      </section>
    </div>
  );
}
