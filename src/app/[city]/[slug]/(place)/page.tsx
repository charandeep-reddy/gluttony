import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getPlaceRating, getVisitsByPlace } from "@/db/queries";
import { getSavedPlaceForUser } from "@/db/saved-places";
import { placeItemsHref, visitHref, logVisitHref, profileHref, placeHref } from "@/lib/links";
import { canEdit, getUser } from "@/lib/auth";
import { getProfilesByUserIds } from "@/db/social";
import { visibilityLabel, parseVisibility } from "@/lib/visibility";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";
import { AdminEditLink } from "@/components/admin/admin-edit-link";
import { VisitNextButton } from "@/components/visit-next-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = { params: Promise<{ city: string; slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };
  return { title: `${place.name} — ${city.name}` };
}

export default async function PlacePage({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const viewer = await getUser();
  const [placeVisits, placeRating, showEdit, savedRow] = await Promise.all([
    getVisitsByPlace(place.id, viewer?.id ?? null),
    getPlaceRating(place.id),
    canEdit(),
    viewer ? getSavedPlaceForUser(viewer.id, place.id) : Promise.resolve(null),
  ]);

  const authorIds = [
    ...new Set(placeVisits.map((v) => v.userId).filter((id): id is string => !!id)),
  ];
  const authorMap = await getProfilesByUserIds(authorIds);
  const authors = new Map(
    [...authorMap.entries()].map(([id, p]) => [id, p.username] as const),
  );

  return (
    <main className="shell">
      <PathCrumbs
        items={[
          { label: city.name, href: `/${city.slug}` },
          { label: place.name },
        ]}
      />

      <section className="relative mb-10 overflow-hidden rounded-3xl bg-card shadow-[var(--shadow-tile)]">
        <div className="relative aspect-[16/10] w-full sm:aspect-[21/9]">
          {place.image ? (
            <MediaImage
              src={place.image}
              alt={place.name}
              variant="hero"
              priority
              className="absolute inset-0 h-full w-full rounded-none object-cover"
            />
          ) : (
            <MediaFallback
              label={place.name}
              variant="hero"
              className="absolute inset-0 h-full w-full rounded-none"
            />
          )}
          <div className="scrim absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 space-y-3 p-5 sm:p-8">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-words font-heading text-3xl font-bold tracking-tight text-white sm:text-5xl">
                {place.name}
              </h1>
              {placeRating.overall != null && (
                <Rating
                  value={placeRating.overall}
                  size="compact"
                  className="mb-1 text-white [&_.score]:text-white/80 [&_svg]:fill-white [&_svg]:text-white"
                />
              )}
            </div>
            <p className="max-w-xl text-sm text-white/75 sm:text-base">{place.address}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {placeRating.visitAvg != null && (
                <span className="chip bg-white/10 text-white/90">Visits {placeRating.visitAvg}</span>
              )}
              {placeRating.foodAvg != null && (
                <span className="chip bg-white/10 text-white/90">Dishes {placeRating.foodAvg}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 border-t border-border/50 p-4 sm:p-5">
          {place.mapsUrl && (
            <a
              href={place.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ExternalLink className="size-3.5" />
              Open in Maps
            </a>
          )}
          <Link
            href={placeItemsHref(city.slug, place.slug)}
            className={cn(buttonVariants({ size: "sm" }))}
          >
            All dishes
          </Link>
          <Link
            href={logVisitHref({ placeId: place.id })}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Log a visit
          </Link>
          <VisitNextButton
            placeId={place.id}
            initiallySaved={!!savedRow}
            initialVisibility={
              savedRow ? parseVisibility(savedRow.visibility) : "public"
            }
            loginNext={placeHref(city.slug, place.slug)}
            signedOut={!viewer}
          />
          {showEdit && (
            <AdminEditLink href={`/admin/places/${place.id}/edit`} allowed />
          )}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Visits</h2>
          <span className="chip">{placeVisits.length}</span>
        </div>

        {placeVisits.length === 0 ? (
          <EmptyState
            title="No visits yet"
            description="Log a meal session when you go back."
            action={{ href: logVisitHref({ placeId: place.id }), label: "Log a visit" }}
          />
        ) : (
          <ul className="space-y-3">
            {placeVisits.map((visit) => {
              const author = visit.userId ? authors.get(visit.userId) : null;
              return (
                <li key={visit.id}>
                  <article className="tile tile-lift flex items-start justify-between gap-3 p-3.5 sm:gap-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={visitHref(city.slug, place.slug, visit.id)}
                        className="font-mono text-sm tabular-nums text-foreground hover:text-primary sm:text-base"
                      >
                        {visit.date.toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </Link>
                      {(author || visit.visibility !== "public") && (
                        <p className="meta mt-1">
                          {author && (
                            <Link
                              href={profileHref(author)}
                              className="hover:text-foreground hover:underline"
                            >
                              @{author}
                            </Link>
                          )}
                          {author && visit.visibility !== "public" ? " · " : null}
                          {visit.visibility !== "public"
                            ? visibilityLabel(visit.visibility)
                            : null}
                        </p>
                      )}
                      {visit.review && (
                        <Link
                          href={visitHref(city.slug, place.slug, visit.id)}
                          className="mt-2 line-clamp-2 block text-sm leading-6 text-muted-foreground hover:text-foreground"
                        >
                          {visit.review}
                        </Link>
                      )}
                    </div>
                    <Link
                      href={visitHref(city.slug, place.slug, visit.id)}
                      className="mt-0.5 shrink-0"
                      aria-label="Open visit"
                    >
                      <Rating value={visit.rating} size="compact" />
                    </Link>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
