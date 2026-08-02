import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  href = "/",
  size = "md",
}: {
  className?: string;
  href?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: { mark: "size-6", word: "text-lg" },
    md: { mark: "size-7", word: "text-xl sm:text-2xl" },
    lg: { mark: "size-9", word: "text-3xl" },
  }[size];

  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2.5 font-heading font-semibold tracking-tight text-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full bg-primary/15 ring-1 ring-primary/30",
          sizes.mark,
        )}
        aria-hidden
      >
        {/* Stacked plates / bite mark */}
        <span className="absolute size-[55%] rounded-full border-2 border-primary/80" />
        <span className="absolute size-[28%] translate-x-[2px] -translate-y-[1px] rounded-full bg-primary" />
      </span>
      <span className={cn("leading-none tracking-[-0.03em]", sizes.word)}>Gluttony</span>
    </Link>
  );
}
