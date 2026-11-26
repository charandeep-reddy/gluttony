import Link from "next/link";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { placeHref } from "@/lib/links";
import { cn } from "@/lib/utils";

/**
 * One place card for every browse surface (home rail, explore, city page).
 * Shows only what the record actually has: photo or fallback tile, name,
 * address, and a rating/visit count when real visits exist.
 */
export function PlaceCard({
  place,
  city,
  visitCount,
  rating,
  showCity = false,
  note,
  badge,
  priority,
  className,
}: {
  place: { name: string; slug: string; image: string | null; address?: string | null };
  city: { name: string; slug: string };
  visitCount?: number;
  rating?: number | null;
  showCity?: boolean;
  /** Replaces the visit count line, e.g. "Last visit 12 Nov". */
  note?: string;
  /** Small label under the name, e.g. who can see a saved place. */
  badge?: string;
  priority?: boolean;
  className?: string;
}) {
  const visits = visitCount ?? 0;
  const sub = showCity ? city.name : place.address;
  return (
    <Link
      href={placeHref(city.slug, place.slug)}
      className={cn("tile tile-lift group flex h-full flex-col overflow-hidden", className)}
    >
      {place.image ? (
        <MediaImage
          src={place.image}
          alt={place.name}
          variant="card"
          priority={priority}
          className="rounded-none rounded-t-2xl"
        />
      ) : (
        <MediaFallback label={place.name} className="rounded-none rounded-t-2xl" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3 sm:p-4">
        <div className="flex min-w-0 items-start justify-between gap-1.5">
          <p className="line-clamp-2 min-w-0 font-heading text-[15px] font-semibold leading-snug group-hover:text-primary sm:text-lg">
            {place.name}
          </p>
          {rating != null && rating > 0 ? <Rating value={rating} size="compact" /> : null}
        </div>
        {sub ? <p className="line-clamp-1 text-xs text-muted-foreground sm:text-sm">{sub}</p> : null}
        {badge ? <span className="chip mt-1 w-fit">{badge}</span> : null}
        {note ? (
          <p className="meta mt-auto pt-0.5">{note}</p>
        ) : visits > 0 ? (
          <p className="meta mt-auto pt-0.5">
            {visits} {visits === 1 ? "visit logged" : "visits logged"}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
