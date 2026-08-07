import Link from "next/link";
import { getPlacesDirectory } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { EmptyState } from "@/components/empty-state";
import { PlacesCityNav } from "@/components/places-city-nav";

export const metadata = {
  title: "Places — Gluttony",
  description: "Every stop in the journal, grouped by city.",
};

export default async function PlacesPage() {
  const rows = await getPlacesDirectory();

  const byCity = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byCity.get(row.cityName) ?? [];
    list.push(row);
    byCity.set(row.cityName, list);
  }

  const cityNav = [...byCity.entries()].map(([cityName, cityPlaces]) => ({
    name: cityName,
    slug: cityPlaces[0]!.citySlug,
  }));

  return (
    <main className="shell">
      <header className="mb-8">
        <p className="meta mb-2">Directory</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Places</h1>
        <p className="lede mt-3 max-w-md">Every stop in the journal, grouped by city.</p>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title="No places yet"
          description="Add a city and a place from the desk."
          action={{ href: "/admin/places/new", label: "Add a place" }}
        />
      ) : (
        <>
          <PlacesCityNav cities={cityNav} />
          <div className="space-y-12">
          {[...byCity.entries()].map(([cityName, cityPlaces]) => (
            <section key={cityName} id={`city-${cityPlaces[0]!.citySlug}`} className="scroll-mt-32">
              <div className="section-head">
                <Link href={`/${cityPlaces[0]!.citySlug}`} className="group min-w-0">
                  <h2 className="truncate text-2xl group-hover:text-primary sm:text-3xl">{cityName}</h2>
                </Link>
                <span className="chip shrink-0">{cityPlaces.length}</span>
              </div>
              {cityPlaces[0]!.cityState && (
                <p className="meta -mt-2 mb-4">{cityPlaces[0]!.cityState}</p>
              )}
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {cityPlaces.map(({ place, visitCount, rating }) => (
                  <li key={place.id} className="min-w-0">
                    <Link
                      href={placeHref(cityPlaces[0]!.citySlug, place.slug)}
                      className="tile tile-lift group flex h-full flex-col overflow-hidden"
                    >
                      {place.image ? (
                        <MediaImage
                          src={place.image}
                          alt={place.name}
                          variant="card"
                          className="rounded-none rounded-t-2xl"
                        />
                      ) : (
                        <MediaFallback label={place.name} className="rounded-none rounded-t-2xl" />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
                        <div className="flex min-w-0 items-start justify-between gap-1.5">
                          <p className="line-clamp-2 min-w-0 font-heading text-base font-semibold leading-snug group-hover:text-primary sm:text-lg">
                            {place.name}
                          </p>
                          {rating.overall != null && (
                            <Rating value={rating.overall} size="compact" />
                          )}
                        </div>
                        <p className="line-clamp-1 text-sm text-muted-foreground">{place.address}</p>
                        <p className="meta mt-auto">
                          {Number(visitCount)} {Number(visitCount) === 1 ? "visit" : "visits"}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        </>
      )}
    </main>
  );
}
