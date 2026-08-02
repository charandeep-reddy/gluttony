import Link from "next/link";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getItemsByVisit, getVisitById } from "@/db/queries";
import { itemHref, placeHref } from "@/lib/links";
import { MediaImage } from "@/components/media-image";
import { Rating } from "@/components/rating";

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

  const visit = await getVisitById(id);
  if (!visit || visit.placeId !== place.id) notFound();

  const visitItems = await getItemsByVisit(visit.id);

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href={`/${city.slug}`}>{city.name}</Link>
          <span className="mx-2 text-border">/</span>
          <Link href={placeHref(city.slug, place.slug)}>{place.name}</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">Visit</span>
        </nav>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="meta mb-2">Visit note</p>
            <h1 className="font-mono text-2xl tabular-nums sm:text-3xl">
              {visit.date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </h1>
            {place.mapsUrl && (
              <a
                href={place.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="stamp mt-4 inline-flex w-fit items-center gap-1.5 hover:bg-primary hover:text-primary-foreground"
              >
                Open in Google Maps
              </a>
            )}
          </div>
          <Rating value={visit.rating} size="md" />
        </div>

        {visit.review && (
          <p className="mt-5 max-w-prose text-[15px] leading-7 text-foreground/85 sm:text-base sm:leading-7">
            {visit.review}
          </p>
        )}
      </header>

      <section className="pt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Ordered</h2>
          <span className="meta">{visitItems.length}</span>
        </div>

        {visitItems.length === 0 ? (
          <p className="lede border-t border-border py-8">No dishes on this visit.</p>
        ) : (
          <ul>
            {visitItems.map((item) => (
              <li key={item.id}>
                <Link
                  href={itemHref(city.slug, place.slug, visit.id, item.id)}
                  className="row group"
                >
                  {item.image && <MediaImage src={item.image} alt={item.name} variant="thumb" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base group-hover:text-primary sm:text-lg">{item.name}</p>
                    <p className="meta mt-1">
                      {item.price != null ? (
                        <span className="normal-case tracking-normal">₹{item.price}</span>
                      ) : (
                        "No price"
                      )}
                    </p>
                    {item.review && (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                        {item.review}
                      </p>
                    )}
                  </div>
                  <Rating value={item.rating} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
