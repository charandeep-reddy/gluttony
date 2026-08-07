import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import {
  getCityBySlug,
  getPlaceByCityIdSlug,
  getItemById,
  getVisitById,
} from "@/db/queries";
import { isCloseFriend } from "@/db/social";
import { getSavedItemForUser } from "@/db/saved-items";
import { placeHref, visitHref, itemHref } from "@/lib/links";
import { canEdit, getUser } from "@/lib/auth";
import { canViewVisit, parseVisibility } from "@/lib/visibility";
import { MediaImage } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { PathCrumbs } from "@/components/path-crumbs";
import { AdminEditLink } from "@/components/admin/admin-edit-link";
import { WantToTryItemButton } from "@/components/want-to-try-item-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ city: string; slug: string; visitId: string; itemId: string }>;
};

async function assertCanViewVisit(visit: {
  visibility: string;
  userId: string | null;
}) {
  const viewer = await getUser();
  const viewerIsCloseFriend =
    viewer && visit.userId && viewer.id !== visit.userId
      ? await isCloseFriend(visit.userId, viewer.id)
      : false;

  return canViewVisit({
    visibility: visit.visibility,
    ownerUserId: visit.userId,
    viewerUserId: viewer?.id ?? null,
    viewerIsCloseFriend,
  });
}

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug, visitId, itemId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };

  const vId = Number(visitId);
  const iId = Number(itemId);
  if (!Number.isInteger(vId) || !Number.isInteger(iId)) {
    return { title: "Item not found" };
  }

  const [visit, item] = await Promise.all([getVisitById(vId), getItemById(iId)]);
  if (!visit || visit.placeId !== place.id || !item || item.visitId !== visit.id) {
    return { title: "Item not found" };
  }

  const allowed = await assertCanViewVisit(visit);
  if (!allowed) return { title: "Item not found" };

  return {
    title: `${item.name} — ${place.name}`,
    description: `Dish ${item.name} at ${place.name} in ${city.name} — rating, review and price on Gluttony.`,
  };
}

export default async function ItemPage({ params }: PageProps) {
  const { city: citySlug, slug, visitId, itemId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const vId = Number(visitId);
  const iId = Number(itemId);
  if (!Number.isInteger(vId) || !Number.isInteger(iId)) notFound();

  const viewer = await getUser();
  const [visit, item, showEdit, savedRow] = await Promise.all([
    getVisitById(vId),
    getItemById(iId),
    canEdit(),
    viewer ? getSavedItemForUser(viewer.id, iId) : Promise.resolve(null),
  ]);
  if (!visit || visit.placeId !== place.id) notFound();
  if (!item || item.visitId !== visit.id) notFound();

  if (!(await assertCanViewVisit(visit))) notFound();

  return (
    <main className="shell">
      <PathCrumbs
        items={[
          { label: city.name, href: `/${city.slug}` },
          { label: place.name, href: placeHref(city.slug, place.slug) },
          {
            label: visit.date.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
            href: visitHref(city.slug, place.slug, visit.id),
          },
          { label: item.name },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        {item.image && (
          <MediaImage src={item.image} alt={item.name} variant="dish" className="shadow-[var(--shadow-tile)]" />
        )}

        <div className={item.image ? "" : "max-w-xl"}>
          <p className="meta mb-2">Dish note</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{item.name}</h1>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {item.price != null && <span className="chip text-sm">₹{item.price}</span>}
            <Rating value={item.rating} size="md" />
          </div>

          {item.review ? (
            <p className="mt-6 max-w-prose text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-8">
              {item.review}
            </p>
          ) : (
            <p className="lede mt-6">No written note for this dish.</p>
          )}

          <div className="mt-6 flex flex-wrap gap-2.5">
            <WantToTryItemButton
              itemId={item.id}
              initiallySaved={!!savedRow}
              initialVisibility={
                savedRow ? parseVisibility(savedRow.visibility) : "public"
              }
              loginNext={itemHref(city.slug, place.slug, visit.id, item.id)}
              signedOut={!viewer}
            />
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
            {showEdit && (
              <AdminEditLink href={`/admin/items/${item.id}/edit`} allowed />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
