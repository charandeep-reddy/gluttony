import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getItemsByVisit, getVisitById } from "@/db/queries";
import { getVisitAuthor, isCloseFriend } from "@/db/social";
import { itemHref, placeHref, profileHref } from "@/lib/links";
import { canEdit, getUser } from "@/lib/auth";
import { canViewVisit, visibilityLabel } from "@/lib/visibility";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = { params: Promise<{ city: string; slug: string; visitId: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };
  const label = `${place.name} — ${city.name}`;
  return {
    title: `Visit — ${place.name}`,
    description: `A logged visit to ${label} — rating, review and dishes on Gluttony.`,
  };
}

export default async function VisitPage({ params }: PageProps) {
  const { city: citySlug, slug, visitId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const id = Number(visitId);
  if (!Number.isInteger(id)) notFound();

  const viewer = await getUser();
  const [visit, showEdit] = await Promise.all([getVisitById(id), canEdit()]);
  if (!visit || visit.placeId !== place.id) notFound();

  const viewerIsCloseFriend =
    viewer && visit.userId && viewer.id !== visit.userId
      ? await isCloseFriend(visit.userId, viewer.id)
      : false;

  if (
    !canViewVisit({
      visibility: visit.visibility,
      ownerUserId: visit.userId,
      viewerUserId: viewer?.id ?? null,
      viewerIsCloseFriend,
    })
  ) {
    notFound();
  }

  const [visitItems, author] = await Promise.all([
    getItemsByVisit(id),
    getVisitAuthor(visit.userId),
  ]);

  const canEditVisit = showEdit || (!!viewer && visit.userId === viewer.id);

  const dateLabel = visit.date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="shell">
      <PathCrumbs
        items={[
          { label: city.name, href: `/${city.slug}` },
          { label: place.name, href: placeHref(city.slug, place.slug) },
          { label: "Visit" },
        ]}
      />

      <header className="tile mb-8 p-5 sm:p-7">
        <p className="meta mb-2 truncate">{city.name} · Meal session</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h1 className="min-w-0 break-words font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              {place.name}
            </h1>
            <p className="meta mt-2">{dateLabel}</p>
          </div>
          <Rating value={visit.rating} size="compact" className="sm:mb-1" />
        </div>
        {author && (
          <p className="mt-3 text-sm text-muted-foreground">
            Logged by{" "}
            <Link
              href={profileHref(author.username)}
              className="font-medium text-primary hover:underline"
            >
              @{author.username}
            </Link>
            {visit.visibility !== "public" && (
              <span className="meta ml-2">{visibilityLabel(visit.visibility)}</span>
            )}
          </p>
        )}
        {visit.review && (
          <p className="mt-5 max-w-prose text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-7">
            {visit.review}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2.5">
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
          {canEditVisit && (
            <Link
              href={`/admin/visits/${visit.id}/edit`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Edit visit
            </Link>
          )}
        </div>
      </header>

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Ordered</h2>
          <span className="chip">{visitItems.length}</span>
        </div>

        {visitItems.length === 0 ? (
          <EmptyState
            title="No dishes on this visit"
            description="Add what you ordered from the journal."
            action={
              canEditVisit
                ? { href: `/admin/items/new?visitId=${visit.id}`, label: "Add a dish" }
                : undefined
            }
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {visitItems.map((item) => (
              <li key={item.id} className="min-w-0">
                <Link
                  href={itemHref(city.slug, place.slug, visit.id, item.id)}
                  className="tile tile-lift group flex h-full flex-col overflow-hidden"
                >
                  {item.image ? (
                    <MediaImage
                      src={item.image}
                      alt={item.name}
                      variant="dish"
                      className="rounded-none rounded-t-2xl"
                    />
                  ) : (
                    <MediaFallback
                      label={item.name}
                      variant="dish"
                      className="rounded-none rounded-t-2xl"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
                    <div className="flex min-w-0 items-start justify-between gap-1.5">
                      <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-normal">
                        {item.name}
                      </p>
                      <Rating value={item.rating} size="compact" />
                    </div>
                    {item.price != null && (
                      <span className="chip w-fit text-[10px] sm:text-xs">₹{item.price}</span>
                    )}
                    {item.review && (
                      <p className="line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                        {item.review}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
