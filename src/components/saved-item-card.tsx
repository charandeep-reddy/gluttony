import Link from "next/link";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { itemHref } from "@/lib/links";

export function SavedItemCard({
  item,
  place,
  city,
  visitId,
  meta,
  priority,
}: {
  item: { id: number; name: string; image: string | null };
  place: { name: string; slug: string };
  city: { name: string; slug: string };
  visitId: number;
  meta?: string;
  priority?: boolean;
}) {
  return (
    <Link
      href={itemHref(city.slug, place.slug, visitId, item.id)}
      className="tile tile-lift group flex h-full flex-col overflow-hidden"
    >
      {item.image ? (
        <MediaImage
          src={item.image}
          alt={item.name}
          variant="card"
          priority={priority}
          className="rounded-none rounded-t-2xl"
        />
      ) : (
        <MediaFallback label={item.name} className="rounded-none rounded-t-2xl" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
        <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-normal">
          {item.name}
        </p>
        <p className="meta truncate">
          {place.name}
          {meta ? ` · ${meta}` : null}
        </p>
      </div>
    </Link>
  );
}
