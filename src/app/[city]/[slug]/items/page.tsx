import Link from "next/link";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getItemsByPlace } from "@/db/queries";
import { itemHref, placeHref } from "@/lib/links";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";

type PageProps = { params: Promise<{ city: string; slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };
  return {
    title: `Dishes — ${place.name}`,
    description: `Every dish logged at ${place.name} in ${city.name}, across all visits on Gluttony.`,
  };
}

export default async function PlaceItemsPage({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const rows = await getItemsByPlace(city.id, slug.toLowerCase());

  return (
    <main className="shell">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: city.name, href: `/${city.slug}` },
            { label: place.name, href: placeHref(city.slug, place.slug) },
            { label: "Dishes" },
          ]}
        />
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">All dishes</h1>
        <p className="lede mt-3">Everything logged at {place.name}, across every visit.</p>
      </header>

      {rows.length === 0 ? (
        <EmptyState title="No dishes entered yet" description="Log dishes when you record a visit." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {rows.map(({ item, visitId, visitDate }) => (
            <li key={item.id} className="min-w-0">
              <Link
                href={itemHref(city.slug, place.slug, visitId, item.id)}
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
                    <p className="line-clamp-2 min-w-0 font-heading text-base font-semibold leading-snug group-hover:text-primary sm:text-lg">
                      {item.name}
                    </p>
                    <Rating value={item.rating} size="compact" />
                  </div>
                  <p className="meta">
                    {visitDate.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {item.price != null && <span className="chip w-fit">₹{item.price}</span>}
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
    </main>
  );
}
