import { cn } from "@/lib/utils";

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Heat dots — appetite signal, not yellow stars */
export function Rating({
  value,
  className,
  size = "sm",
  showValue = true,
}: {
  value: number;
  className?: string;
  size?: "sm" | "md";
  showValue?: boolean;
}) {
  if (!value || value <= 0) return null;

  const filled = Math.min(5, Math.max(0, Math.round(value)));
  const label = formatScore(value);
  const dot = size === "md" ? "size-2" : "size-1.5";

  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-2", className)}
      aria-label={`${label} out of 5`}
      title={`${label}/5`}
    >
      <span className="inline-flex items-center gap-1" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "rounded-full transition-colors",
              dot,
              i < filled ? "bg-primary shadow-[0_0_6px_rgb(255_75_58/0.45)]" : "bg-border",
            )}
          />
        ))}
      </span>
      {showValue && <span className="score text-muted-foreground">{label}</span>}
    </span>
  );
}
