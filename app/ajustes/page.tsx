"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Target, Plus, Trash2 } from "lucide-react";

type Status = {
  hasKeys: boolean;
  apiKeyMasked: string | null;
  monthlyGoal: number | null;
  lastSync: { ts: number; ok: number; message: string | null } | null;
};

type Msg = { text: string; error: boolean } | null;
type Deposit = { id: string; date: string; amount: number; description: string | null };

function parseSpanishNumber(input: string): number | null {
  const s = input.trim().replace(/\s/g, "");
  if (!s) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(s)) return NaN;
  const hasBoth = s.includes(".") && s.includes(",");
  const normalized = hasBoth
    ? s.replace(/\./g, "").replace(",", ".")
    : s.includes(",")
    ? s.replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(s)
    ? s.replace(/\./g, "")
    : s;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

async function readMessage(res: Response): Promise<string> {
  if (res.status === 401) return "Sesión caducada: recarga la página y vuelve a entrar.";
  const data = await res.json().catch(() => null);
  return data?.message ?? `Error ${res.status}`;
}

export default function AjustesPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [goal, setGoal] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [goalMsg, setGoalMsg] = useState<Msg>(null);
  const [saving, setSaving] = useState(false);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [capDate, setCapDate] = useState("");
  const [capAmount, setCapAmount] = useState("");
  const [capDesc, setCapDesc] = useState("");
  const [capMsg, setCapMsg] = useState<Msg>(null);
  const [capSaving, setCapSaving] = useState(false);

  function loadStatus() {
    fetch("/api/settings")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((s: Status) => {
        setStatus(s);
        setLoadError(false);
        if (s.monthlyGoal) setGoal(String(s.monthlyGoal).replace(".", ","));
      })
      .catch(() => setLoadError(true));
  }

  function loadCapitalDeposits() {
    fetch("/api/capital")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setDeposits(d.deposits || []))
      .catch(() => setDeposits([]));
  }

  useEffect(() => {
    loadStatus();
    loadCapitalDeposits();
  }, []);

  async function saveKeys() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey, apiSecret }),
      });
      if (!res.ok) throw new Error(await readMessage(res));
      setMsg({ text: "Claves guardadas. Ya puedes sincronizar desde el Resumen.", error: false });
      setApiKey("");
      setApiSecret("");
      loadStatus();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Error de red al guardar", error: true });
    } finally {
      setSaving(false);
    }
  }

  async function saveGoal() {
    setGoalMsg(null);
    const parsed = goal.trim() ? parseSpanishNumber(goal) : null;
    if (parsed !== null && (Number.isNaN(parsed) || parsed <= 0)) {
      setGoalMsg({ text: "Formato no válido. Ejemplos: 1500 · 1.500 · 1500,50", error: true });
      return;
    }
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlyGoal: parsed }),
      });
      if (!res.ok) throw new Error(await readMessage(res));
      setGoalMsg({
        text: parsed === null ? "Objetivo desactivado." : `Objetivo guardado: ${parsed.toLocaleString("es-ES")} $/mes.`,
        error: false,
      });
      loadStatus();
    } catch (e) {
      setGoalMsg({ text: e instanceof Error ? e.message : "Error de red al guardar", error: true });
    }
  }

  async function saveCapitalDeposit() {
    setCapMsg(null);
    if (!capDate || !capAmount) {
      setCapMsg({ text: "Fecha y cantidad requeridas", error: true });
      return;
    }
    const amount = parseSpanishNumber(capAmount);
    if (amount === null || Number.isNaN(amount) || amount <= 0) {
      setCapMsg({ text: "Cantidad inválida", error: true });
      return;
    }
    setCapSaving(true);
    try {
      const res = await fetch("/api/capital", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: capDate, amount, description: capDesc || null }),
      });
      if (!res.ok) throw new Error(await readMessage(res));
      setCapMsg({ text: "Ingreso registrado", error: false });
      setCapDate("");
      setCapAmount("");
      setCapDesc("");
      loadCapitalDeposits();
    } catch (e) {
      setCapMsg({ text: e instanceof Error ? e.message : "Error al guardar", error: true });
    } finally {
      setCapSaving(false);
    }
  }

  async function deleteCapitalDeposit(id: string) {
    if (!confirm("¿Eliminar este ingreso?")) return;
    try {
      await fetch(`/api/capital?id=${id}`, { method: "DELETE" });
      loadCapitalDeposits();
    } catch (e) {
      setCapMsg({ text: "Error al eliminar", error: true });
    }
  }

  return (
    <div className="space-y-5 md:space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Ajustes</h1>
        <p className="text-sm text-muted">Conexión con la API de Bitunix e ingresos de capital</p>
      </div>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm">
          <KeyRound size={16} className="text-accent shrink-0" />
          {loadError ? (
            <span className="text-loss">No se pudo cargar el estado. <button onClick={loadStatus} className="underline">Reintentar</button></span>
          ) : status === null ? (
            <span className="text-muted">Cargando…</span>
          ) : status.hasKeys ? (
            <span>Claves configuradas: <span className="font-mono">{status.apiKeyMasked}</span></span>
          ) : (
            <span className="text-muted">Todavía no has guardado tus claves API.</span>
          )}
        </div>

        <div className="space-y-2">
          <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API Key" autoComplete="off" className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm font-mono outline-none focus:border-accent" />
          <input value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} placeholder="API Secret" type="password" autoComplete="off" className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm font-mono outline-none focus:border-accent" />
          <button onClick={saveKeys} disabled={saving || !apiKey.trim() || !apiSecret.trim()} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50">{saving ? "Guardando…" : "Guardar claves"}</button>
          {msg && <p className={`text-sm ${msg.error ? "text-loss" : "text-win"}`}>{msg.text}</p>}
        </div>
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Target size={16} className="text-accent" /> Objetivo mensual de comisiones
        </div>
        <p className="text-sm text-muted">Si fijas un objetivo, la página de Comisiones te mostrará el progreso y el ritmo proyectado.</p>
        <div className="flex gap-2 flex-wrap">
          <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ej: 1500 o 1.500,50" inputMode="decimal" className="w-44 rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm outline-none focus:border-accent" />
          <button onClick={saveGoal} className="rounded-lg bg-surface-2 border border-borderc px-4 py-2.5 text-sm font-semibold hover:border-accent transition-colors">Guardar objetivo</button>
        </div>
        {goalMsg && <p className={`text-sm ${goalMsg.error ? "text-loss" : "text-win"}`}>{goalMsg.text}</p>}
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <Plus size={16} className="text-accent" /> Ingresos de capital (depósitos manuales)
        </div>
        <p className="text-sm text-muted">Registra los depósitos que haces manualmente. Así el gráfico diferencia comisiones ganadas vs capital inyectado.</p>
        <div className="space-y-2">
          <input type="date" value={capDate} onChange={(e) => setCapDate(e.target.value)} className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm outline-none focus:border-accent" />
          <input type="text" value={capAmount} onChange={(e) => setCapAmount(e.target.value)} placeholder="Cantidad (ej: 1000 o 1.000,50)" inputMode="decimal" className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm outline-none focus:border-accent" />
          <input type="text" value={capDesc} onChange={(e) => setCapDesc(e.target.value)} placeholder="Descripción (opcional)" className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm outline-none focus:border-accent" />
          <button onClick={saveCapitalDeposit} disabled={capSaving || !capDate || !capAmount} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50">{capSaving ? "Guardando…" : "Registrar depósito"}</button>
          {capMsg && <p className={`text-sm ${capMsg.error ? "text-loss" : "text-win"}`}>{capMsg.text}</p>}
        </div>
        {deposits.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-borderc pt-3">
            <div className="text-xs font-semibold text-muted">Ingresos registrados:</div>
            {deposits.map((d) => (
              <div key={d.id} className="flex items-center justify-between p-2 rounded bg-surface-2 text-sm">
                <div><div className="font-medium">{d.date}</div>{d.description && <div className="text-xs text-muted">{d.description}</div>}</div>
                <div className="flex items-center gap-2"><span className="font-semibold text-accent">${d.amount.toLocaleString("es-ES")}</span><button onClick={() => deleteCapitalDeposit(d.id)} className="p-1 text-muted hover:text-loss transition-colors"><Trash2 size={14} /></button></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-borderc bg-surface p-4 md:p-5 text-sm space-y-2">
        <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={16} className="text-accent" /> Cómo crear la clave API en Bitunix</div>
        <ol className="list-decimal ml-5 space-y-1 text-muted">
          <li>Entra en Bitunix → perfil → <b>API Management</b> → Create API.</li>
          <li>Dale permisos de <b>solo lectura</b> (read-only).</li>
          <li>La lista blanca de IPs es opcional.</li>
          <li>Pega aquí la API Key y el Secret.</li>
        </ol>
      </section>
    </div>
  );
}
