import Link from "next/link";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { placeHref } from "@/lib/links";

export function SavedPlaceCard({
  place,
  city,
  meta,
  priority,
}: {
  place: { name: string; slug: string; image: string | null };
  city: { name: string; slug: string };
  meta?: string;
  priority?: boolean;
}) {
  return (
    <Link
      href={placeHref(city.slug, place.slug)}
      className="tile tile-lift group flex h-full flex-col overflow-hidden"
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
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
        <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-normal">
          {place.name}
        </p>
        <p className="meta truncate">
          {city.name}
          {meta ? ` · ${meta}` : null}
        </p>
      </div>
    </Link>
  );
}
