import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { SavedItemCard } from "@/components/saved-item-card";
import { VisitRowCard } from "@/components/visit-row-card";
import { profileHref, visitHref } from "@/lib/links";

export function FeedSection({
  feed,
  authorMap,
}: {
  feed: {
    visit: { id: number; date: Date; rating: number; review: string | null; userId: string | null };
    place: { name: string; slug: string; image: string | null };
    city: { name: string; slug: string };
  }[];
  authorMap: Map<string, { username: string; displayName: string }>;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">From people you follow</h2>
      </div>
      {feed.length === 0 ? (
        <EmptyState
          title="Follow someone"
          description="Search for someone by username — their public notes show up here. Close friends notes appear if they listed you."
          action={{ href: "/search", label: "Search people" }}
          secondaryAction={{ href: "/rooms", label: "Open plans" }}
        />
      ) : (
        <ul className="space-y-3">
          {feed.map(({ visit, place, city }) => {
            const author = visit.userId ? authorMap.get(visit.userId) : null;
            const dateLabel = new Date(visit.date).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            });
            const visitUrl = visitHref(city.slug, place.slug, visit.id);
            return (
              <li key={`${visit.id}-${visit.userId}`}>
                <VisitRowCard
                  href={visitUrl}
                  placeName={place.name}
                  placeImage={place.image}
                  rating={visit.rating}
                  review={visit.review}
                  meta={
                    author
                      ? `@${author.username} · ${city.name} · ${dateLabel}`
                      : `${city.name} · ${dateLabel}`
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * Rooms this visitor can walk straight back into. Rendered for guests too —
 * after voting through a shared link, this is the only thread back to it.
 */

export function SavedItemsGrid({
  savedItems,
  username,
}: {
  savedItems: {
    saved: { visibility: string };
    item: { id: number; name: string; image: string | null };
    visit: { id: number };
    place: { name: string; slug: string };
    city: { name: string; slug: string };
  }[];
  username: string;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Want to try</h2>
        {savedItems.length > 0 && (
          <Link
            href={profileHref(username)}
            className="text-sm font-medium text-primary hover:underline"
          >
            All on profile
          </Link>
        )}
      </div>
      {savedItems.length === 0 ? (
        <EmptyState
          title="No dishes saved yet"
          description="Tap Want to try on any dish page — pick who can see it and you're done."
          action={{ href: "/places", label: "Browse places" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {savedItems.map(({ item, place, city, visit }, index) => (
            <li key={item.id} className="min-w-0">
              <SavedItemCard
                item={item}
                place={place}
                city={city}
                visitId={visit.id}
                priority={index < 2}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

