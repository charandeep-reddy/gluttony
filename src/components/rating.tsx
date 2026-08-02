import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function Rating({
  value,
  className,
  size = "sm",
  showValue = true,
}: {
  value: number;
  className?: string;
  size?: "sm" | "md" | "compact";
  showValue?: boolean;
}) {
  if (!value || value <= 0) return null;

  const filled = Math.min(5, Math.max(0, Math.round(value)));
  const label = formatScore(value);

  if (size === "compact") {
    return (
      <span
        className={cn("inline-flex shrink-0 items-center gap-0.5", className)}
        aria-label={`${label} out of 5 stars`}
        title={`${label}/5`}
      >
        <Star className="size-3.5 fill-primary text-primary" aria-hidden />
        {showValue && <span className="score text-xs text-muted-foreground">{label}</span>}
      </span>
    );
  }

  const icon = size === "md" ? "size-4" : "size-3.5";

  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1.5", className)}
      aria-label={`${label} out of 5 stars`}
      title={`${label}/5`}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={cn(
              icon,
              i < filled
                ? "fill-primary text-primary"
                : "fill-transparent text-muted-foreground/40",
            )}
          />
        ))}
      </span>
      {showValue && <span className="score text-muted-foreground">{label}</span>}
    </span>
  );
}
