import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { canDelete } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { visitHref } from "@/lib/links";
import { deleteCity, deleteItem, deletePlace, deleteVisit } from "../actions";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Admin — Gluttony" };

type PageProps = {
  searchParams: Promise<{ created?: string; deleted?: string }>;
};

export default async function AdminPage({ searchParams }: PageProps) {
  const [allowDelete, { created, deleted }, cityRows, placeRows, recentVisits, recentItems] =
    await Promise.all([
      canDelete(),
      searchParams,
      db
        .select({ id: cities.id, name: cities.name, state: cities.state })
        .from(cities)
        .orderBy(asc(cities.name)),
      db
        .select({
          place: { id: places.id, name: places.name },
          city: { name: cities.name },
        })
        .from(places)
        .innerJoin(cities, eq(places.cityId, cities.id))
        .orderBy(asc(places.name)),
      db
        .select({
          visit: { id: visits.id, date: visits.date },
          place: { name: places.name, slug: places.slug },
          city: { name: cities.name, slug: cities.slug },
        })
        .from(visits)
        .innerJoin(places, eq(visits.placeId, places.id))
        .innerJoin(cities, eq(places.cityId, cities.id))
        .orderBy(desc(visits.date))
        .limit(12),
      db
        .select({
          item: { id: items.id, name: items.name },
          place: { name: places.name },
          city: { name: cities.name },
        })
        .from(items)
        .innerJoin(visits, eq(items.visitId, visits.id))
        .innerJoin(places, eq(visits.placeId, places.id))
        .innerJoin(cities, eq(places.cityId, cities.id))
        .orderBy(desc(items.createdAt))
        .limit(8),
    ]);

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">Journal desk</p>
        <h1 className="text-4xl sm:text-5xl">Post</h1>
        <p className="lede mt-4 max-w-md">
          Log visits, add places and dishes. Images go to Supabase Storage.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/admin/visit/new" className="stamp border-foreground bg-foreground text-background hover:bg-primary hover:border-primary">
            Log a visit
          </Link>
          <Link href="/admin/cities/new" className="stamp hover:bg-primary hover:text-primary-foreground">
            New city
          </Link>
          <Link href="/admin/places/new" className="stamp hover:bg-primary hover:text-primary-foreground">
            New place
          </Link>
          <Link href="/admin/items/new" className="stamp hover:bg-primary hover:text-primary-foreground">
            New dish
          </Link>
        </div>
      </header>

      {(created || deleted) && (
        <p className="mt-6 border border-border bg-secondary/50 px-3 py-2 text-sm">
          {created ? `Created ${created}.` : `Deleted ${deleted}.`}
        </p>
      )}

      <section className="py-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Recent visits</h2>
          <span className="meta">{recentVisits.length}</span>
        </div>
        {recentVisits.length === 0 ? (
          <p className="lede border-t border-border py-6">Nothing logged yet.</p>
        ) : (
          <ul>
            {recentVisits.map(({ visit, place, city }) => (
              <li key={visit.id} className="row items-center">
                <Link
                  href={visitHref(city.slug, place.slug, visit.id)}
                  className="min-w-0 flex-1 group"
                >
                  <p className="truncate text-base group-hover:text-primary sm:text-lg">
                    {place.name}
                  </p>
                  <p className="meta mt-1">
                    {city.name}
                    {" · "}
                    {visit.date.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </Link>
                {allowDelete && (
                  <form action={deleteVisit}>
                    <input type="hidden" name="id" value={visit.id} />
                    <Button type="submit" variant="destructive" size="xs">
                      Delete
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pb-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Recent dishes</h2>
          <span className="meta">{recentItems.length}</span>
        </div>
        {recentItems.length === 0 ? (
          <p className="lede border-t border-border py-6">No dishes yet.</p>
        ) : (
          <ul>
            {recentItems.map(({ item, place, city }) => (
              <li key={item.id} className="row items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base sm:text-lg">{item.name}</p>
                  <p className="meta mt-1">
                    {place.name} · {city.name}
                  </p>
                </div>
                {allowDelete && (
                  <form action={deleteItem}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="destructive" size="xs">
                      Delete
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="pb-8">
        <h2 className="mb-3 text-2xl sm:text-3xl">Cities</h2>
        <ul>
          {cityRows.map((city) => (
            <li key={city.id} className="row items-center">
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-lg">{city.name}</p>
                {city.state && <p className="meta mt-1">{city.state}</p>}
              </div>
              {allowDelete && (
                <form action={deleteCity}>
                  <input type="hidden" name="id" value={city.id} />
                  <Button type="submit" variant="destructive" size="xs">
                    Delete
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="pb-4">
        <h2 className="mb-3 text-2xl sm:text-3xl">Places</h2>
        <ul>
          {placeRows.map(({ place, city }) => (
            <li key={place.id} className="row items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-base sm:text-lg">{place.name}</p>
                <p className="meta mt-1">{city.name}</p>
              </div>
              {allowDelete && (
                <form action={deletePlace}>
                  <input type="hidden" name="id" value={place.id} />
                  <Button type="submit" variant="destructive" size="xs">
                    Delete
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
