import Link from "next/link";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlaceByCityIdSlug, getPlaceRating, getVisitsByPlace } from "@/db/queries";
import { placeItemsHref, visitHref } from "@/lib/links";
import { MediaImage } from "@/components/media-image";
import { Rating } from "@/components/rating";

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

  const [placeVisits, placeRating] = await Promise.all([
    getVisitsByPlace(place.id),
    getPlaceRating(place.id),
  ]);

  const breakdown = [
    placeRating.visitAvg != null ? `Visits ${placeRating.visitAvg}` : null,
    placeRating.foodAvg != null ? `Dishes ${placeRating.foodAvg}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href={`/${city.slug}`}>{city.name}</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">{place.name}</span>
        </nav>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <h1 className="text-4xl sm:text-5xl">{place.name}</h1>
              {placeRating.overall != null && (
                <Rating value={placeRating.overall} size="md" className="mb-1" />
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">{place.address}</p>
            {breakdown && <p className="meta mt-2">{breakdown}</p>}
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
          <Link
            href={placeItemsHref(city.slug, place.slug)}
            className="stamp w-fit hover:bg-primary hover:text-primary-foreground"
          >
            All dishes
          </Link>
        </div>
      </header>

      {place.image && (
        <div className="border-b border-border py-6">
          <MediaImage src={place.image} alt={place.name} />
        </div>
      )}

      <section className="pt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Visits</h2>
          <span className="meta">{placeVisits.length}</span>
        </div>

        {placeVisits.length === 0 ? (
          <p className="lede border-t border-border py-8">No visits yet.</p>
        ) : (
          <ul>
            {placeVisits.map((visit) => (
              <li key={visit.id}>
                <Link href={visitHref(city.slug, place.slug, visit.id)} className="row group">
                  <div className="min-w-0">
                    <p className="font-mono text-sm tabular-nums group-hover:text-primary sm:text-base">
                      {visit.date.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                    {visit.review && (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                        {visit.review}
                      </p>
                    )}
                  </div>
                  <Rating value={visit.rating} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
