"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquarePlus, X } from "lucide-react";

export default function NoteForm({ tradeId, count }: { tradeId: string; count: number }) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function save() {
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trade_id: tradeId, content, tags: tags.trim() || null }),
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("Sesión caducada: recarga la página y vuelve a entrar.");
        }
        const data = await res.json().catch(() => null);
        throw new Error(data?.message ?? `Error ${res.status}`);
      }
      setOpen(false);
      setContent("");
      setTags("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red al guardar la nota");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 p-2 -m-1 rounded-lg text-muted hover:text-accent transition-colors"
        title="Añadir nota"
        aria-label={`Añadir nota al trade${count > 0 ? ` (${count} notas)` : ""}`}
      >
        <MessageSquarePlus size={18} />
        {count > 0 && <span className="text-xs text-accent">{count}</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 pt-[8vh] sm:pt-0 px-3"
          onClick={() => setOpen(false)}
        >
          {/* En móvil arriba (el teclado de iOS taparía un bottom sheet) */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nota del trade"
            className="w-full max-w-md rounded-xl border border-borderc bg-surface p-5 text-left max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Nota del trade</h3>
              <button
                onClick={() => setOpen(false)}
                className="text-muted hover:text-foreground"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <textarea
              autoFocus
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="¿Qué hiciste bien? ¿Qué mejorarías? Setup, emociones, contexto…"
              className="w-full rounded-lg border border-borderc bg-surface-2 p-3 text-base md:text-sm outline-none focus:border-accent"
            />
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Etiquetas (ej: breakout, fomo, buena-gestión)"
              className="mt-2 w-full rounded-lg border border-borderc bg-surface-2 p-2.5 text-base md:text-sm outline-none focus:border-accent"
            />
            {error && <p className="mt-2 text-sm text-loss">{error}</p>}
            <button
              onClick={save}
              disabled={saving || !content.trim()}
              className="mt-3 w-full rounded-lg bg-accent py-2 text-sm font-semibold text-black hover:bg-accent-dim transition-colors disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar nota"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
