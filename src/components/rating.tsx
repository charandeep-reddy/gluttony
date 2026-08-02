import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function Rating({
  value,
  className,
  size = "sm",
}: {
  value: number;
  className?: string;
  size?: "sm" | "md";
}) {
  if (!value || value <= 0) return null;

  const filled = Math.min(5, Math.max(0, Math.round(value)));
  const label = formatScore(value);
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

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
              i < filled ? "fill-primary text-primary" : "fill-transparent text-border",
            )}
          />
        ))}
      </span>
      <span className="score text-muted-foreground">({label})</span>
    </span>
  );
}
