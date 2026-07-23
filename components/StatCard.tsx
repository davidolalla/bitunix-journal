export default function StatCard({
  label,
  value,
  sub,
  tone,
  big,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "win" | "loss" | "accent";
  big?: boolean;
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
      <div className="text-[11px] md:text-xs text-muted uppercase tracking-wide">{label}</div>
      <div
        className={`mt-1 font-bold tabular-nums whitespace-nowrap leading-tight ${toneClass} ${
          big
            ? "text-[clamp(1.25rem,6vw,1.5rem)] md:text-3xl"
            : "text-[clamp(0.95rem,4.6vw,1.125rem)] md:text-2xl"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-[11px] md:text-xs text-muted leading-snug">{sub}</div>}
    </div>
  );
}
