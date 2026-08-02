import Link from "next/link";
import { getPlacesDirectory } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Places — Gluttony" };

export default async function PlacesPage() {
  const rows = await getPlacesDirectory();

  const byCity = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byCity.get(row.cityName) ?? [];
    list.push(row);
    byCity.set(row.cityName, list);
  }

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
        <div className="space-y-12">
          {[...byCity.entries()].map(([cityName, cityPlaces]) => (
            <section key={cityName}>
              <div className="section-head">
                <Link href={`/${cityPlaces[0]!.citySlug}`} className="group">
                  <h2 className="text-2xl group-hover:text-primary sm:text-3xl">{cityName}</h2>
                </Link>
                <span className="chip">{cityPlaces.length}</span>
              </div>
              {cityPlaces[0]!.cityState && (
                <p className="meta -mt-2 mb-4">{cityPlaces[0]!.cityState}</p>
              )}
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cityPlaces.map(({ place, visitCount, rating }) => (
                  <li key={place.id}>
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
                      <div className="flex flex-1 flex-col gap-2 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-heading text-lg font-semibold group-hover:text-primary">
                            {place.name}
                          </p>
                          {rating.overall != null && (
                            <Rating value={rating.overall} showValue={false} />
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
      )}
    </main>
  );
}
