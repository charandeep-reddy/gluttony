import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, visits } from "@/db/schema";
import { getPlaceRatings } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { MediaImage } from "@/components/media-image";
import { Rating } from "@/components/rating";

export const revalidate = 60;
export const metadata = { title: "Places — Gluttony" };

export default async function PlacesPage() {
  const rows = await db
    .select({
      place: places,
      visitCount: sql<number>`count(${visits.id})`,
      cityName: cities.name,
      citySlug: cities.slug,
      cityState: cities.state,
    })
    .from(places)
    .innerJoin(cities, eq(places.cityId, cities.id))
    .leftJoin(visits, eq(visits.placeId, places.id))
    .groupBy(places.id, cities.id)
    .orderBy(asc(cities.name), asc(places.name));

  const ratings = await getPlaceRatings(rows.map((r) => r.place.id));

  const byCity = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byCity.get(row.cityName) ?? [];
    list.push(row);
    byCity.set(row.cityName, list);
  }

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <p className="meta mb-3">Directory</p>
        <h1 className="text-4xl sm:text-5xl">Places</h1>
        <p className="lede mt-3 max-w-md">Every stop in the journal, grouped by city.</p>
      </header>

      {rows.length === 0 ? (
        <p className="lede py-10">No places yet.</p>
      ) : (
        <div className="divide-y divide-border">
          {[...byCity.entries()].map(([cityName, cityPlaces]) => (
            <section key={cityName} className="py-8">
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <Link href={`/${cityPlaces[0].citySlug}`} className="group">
                  <h2 className="text-2xl group-hover:text-primary sm:text-3xl">{cityName}</h2>
                </Link>
                <span className="meta">{cityPlaces.length}</span>
              </div>
              {cityPlaces[0].cityState && (
                <p className="meta mb-4">{cityPlaces[0].cityState}</p>
              )}
              <ul>
                {cityPlaces.map(({ place, visitCount }) => {
                  const overall = ratings.get(place.id)?.overall ?? null;
                  return (
                    <li key={place.id}>
                      <Link
                        href={placeHref(cityPlaces[0].citySlug, place.slug)}
                        className="row group"
                      >
                        {place.image && (
                          <MediaImage src={place.image} alt={place.name} variant="thumb" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-base group-hover:text-primary sm:text-lg">
                            {place.name}
                          </p>
                          <p className="mt-1 truncate text-sm text-muted-foreground">
                            {place.address}
                          </p>
                          <p className="meta mt-1">
                            {Number(visitCount)} {Number(visitCount) === 1 ? "visit" : "visits"}
                          </p>
                        </div>
                        {overall != null && <Rating value={overall} className="pt-1" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
