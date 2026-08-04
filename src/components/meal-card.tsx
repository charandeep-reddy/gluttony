import type { ReactNode } from "react";
import Link from "next/link";
import { Rating } from "@/components/rating";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { cn } from "@/lib/utils";
import { mealSourceLabel } from "@/lib/meals";

type MealCardProps = {
  title: string;
  image?: string | null;
  source: string;
  sourceNote?: string | null;
  date: Date;
  rating?: number;
  review?: string | null;
  meta?: ReactNode;
  href?: string;
  /** Interactive controls (Edit/Delete…) — switches the row to a title-link layout. */
  actions?: ReactNode;
  variant?: "row" | "card";
  priority?: boolean;
  className?: string;
};

function SourceChip({ source, className }: { source: string; className?: string }) {
  return (
    <span className={cn("chip", className)}>{mealSourceLabel(source)}</span>
  );
}

/** Personal meal entry — used in feeds, profile, and the journal desk. */
export function MealCard({
  title,
  image,
  source,
  sourceNote,
  date,
  rating = 0,
  review,
  meta,
  href,
  actions,
  variant = "row",
  priority = false,
  className,
}: MealCardProps) {
  const dateLabel = new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(variant === "row" ? { year: "numeric" as const } : {}),
  });

  const metaLine = (
    <>
      {sourceNote ? (
        <>
          <span className="font-medium text-foreground/70">from {sourceNote}</span>
          {" · "}
        </>
      ) : null}
      {dateLabel}
      {meta ? (
        <>
          {" · "}
          {meta}
        </>
      ) : null}
    </>
  );

  const imageBlock =
    variant === "row" ? (
      image ? (
        <MediaImage
          src={image}
          alt=""
          variant="thumb"
          priority={priority}
          className="size-12 shrink-0 rounded-xl"
        />
      ) : (
        <MediaFallback
          label={title}
          variant="thumb"
          className="size-12 shrink-0 rounded-xl"
        />
      )
    ) : image ? (
      <MediaImage
        src={image}
        alt=""
        variant="card"
        priority={priority}
        className="rounded-none rounded-t-2xl"
      />
    ) : (
      <MediaFallback
        label={title}
        variant="card"
        className="rounded-none rounded-t-2xl"
      />
    );

  const inner = (
    <>
      {imageBlock}
      {variant === "card" ? (
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
          <div className="flex min-w-0 items-start justify-between gap-1.5">
            <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-normal">
              {title}
            </p>
            {rating > 0 && <Rating value={rating} size="compact" />}
          </div>
          <p className="meta truncate">
            <SourceChip source={source} />
            {" · "}
            {metaLine}
          </p>
          {review && (
            <p className="line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
              {review}
            </p>
          )}
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          {actions ? (
            <>
              <Link
                href={href ?? "#"}
                className="block font-heading text-lg font-semibold after:absolute after:inset-0 hover:text-primary"
                tabIndex={href ? undefined : -1}
              >
                <span className="line-clamp-2 sm:truncate">{title}</span>
              </Link>
              <p className="meta relative z-10 mt-1 truncate">
                <SourceChip source={source} />
                {" · "}
                {metaLine}
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <p className="truncate font-heading text-lg font-semibold">{title}</p>
                <SourceChip source={source} className="shrink-0" />
              </div>
              <p className="meta relative z-10 mt-1 truncate">{metaLine}</p>
            </>
          )}
          {review ? (
            <p className="relative z-10 mt-2 line-clamp-2 text-sm text-foreground/80">{review}</p>
          ) : null}
        </div>
      )}
      {variant === "row" && rating > 0 ? (
        <Rating value={rating} size="compact" className="relative z-10 shrink-0" />
      ) : null}
      {actions ? (
        <div className="relative z-10 flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </>
  );

  if (variant === "row" && !actions && href) {
    return (
      <Link
        href={href}
        className={cn("tile tile-lift relative flex items-center gap-3 p-4", className)}
      >
        {inner}
      </Link>
    );
  }

  return (
    <div
      className={cn(
        variant === "row"
          ? "tile tile-lift relative flex items-center gap-3 p-4"
          : "tile tile-lift group flex h-full flex-col overflow-hidden",
        className,
      )}
    >
      {inner}
    </div>
  );
}
