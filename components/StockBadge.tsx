type Props = { state: "in" | "out" | "unknown"; label: string };

/** Stock status chip, sized for the dark page header. */
export default function StockBadge({ state, label }: Props) {
  const dot = state === "in" ? "bg-emerald-500" : state === "out" ? "bg-kohaku" : "bg-muted";
  return (
    <span className="inline-flex items-center gap-2.5 h-9 px-4 bg-white text-ink text-sm font-bold">
      <span className={`w-2.5 h-2.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
