import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getItemsByVisit, getVisitById } from "@/db/queries";
import { itemHref, placeHref } from "@/lib/links";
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
  return { title: `Visit — ${place.name}` };
}

export default async function VisitPage({ params }: PageProps) {
  const { city: citySlug, slug, visitId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const id = Number(visitId);
  if (!Number.isInteger(id)) notFound();

  const [visit, visitItems] = await Promise.all([getVisitById(id), getItemsByVisit(id)]);
  if (!visit || visit.placeId !== place.id) notFound();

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
        <p className="meta mb-2">Meal session · {place.name}</p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{dateLabel}</h1>
          <Rating value={visit.rating} size="md" />
        </div>
        {visit.review && (
          <p className="mt-5 max-w-prose text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-7">
            {visit.review}
          </p>
        )}
        {place.mapsUrl && (
          <a
            href={place.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-5")}
          >
            <ExternalLink className="size-3.5" />
            Open in Maps
          </a>
        )}
      </header>

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Ordered</h2>
          <span className="chip">{visitItems.length}</span>
        </div>

        {visitItems.length === 0 ? (
          <EmptyState title="No dishes on this visit" description="Add what you ordered from the desk." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {visitItems.map((item) => (
              <li key={item.id}>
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
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-heading text-lg font-semibold group-hover:text-primary">
                        {item.name}
                      </p>
                      <Rating value={item.rating} showValue={false} />
                    </div>
                    {item.price != null && <span className="chip w-fit">₹{item.price}</span>}
                    {item.review && (
                      <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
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
