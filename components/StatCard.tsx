export default function StatCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "win" | "loss" | "accent";
}) {
  const toneClass =
    tone === "win"
      ? "text-win"
      : tone === "loss"
      ? "text-loss"
      : tone === "accent"
      ? "text-accent"
      : "text-foreground";
  return (
    <div className="rounded-xl border border-borderc bg-surface p-4">
      <div className="text-xs text-muted uppercase tracking-wide">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${toneClass}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}
