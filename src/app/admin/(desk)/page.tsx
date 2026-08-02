import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { canDelete } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { visitHref } from "@/lib/links";
import { deleteCity, deleteItem, deletePlace, deleteVisit } from "../actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Desk — Gluttony" };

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
      <header className="mb-8">
        <p className="meta mb-2">Journal desk</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Log</h1>
        <p className="lede mt-3 max-w-md">
          Log visits, add places and dishes. Fast tool, same brand.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/admin/visit/new" className={cn(buttonVariants())}>
            Log a visit
          </Link>
          <Link href="/admin/cities/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New city
          </Link>
          <Link href="/admin/places/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New place
          </Link>
          <Link href="/admin/items/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New dish
          </Link>
        </div>
      </header>

      {(created || deleted) && (
        <p className="mb-6 rounded-xl border border-live/30 bg-live/10 px-4 py-3 text-sm text-live">
          {created ? `Logged: ${created}.` : `Deleted ${deleted}.`}
        </p>
      )}

      <section className="mb-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Recent visits</h2>
          <span className="chip">{recentVisits.length}</span>
        </div>
        {recentVisits.length === 0 ? (
          <p className="lede">Nothing logged yet.</p>
        ) : (
          <ul className="tile divide-y divide-border/60 overflow-hidden px-1">
            {recentVisits.map(({ visit, place, city }) => (
              <li key={visit.id} className="row items-center border-0 px-3">
                <Link
                  href={visitHref(city.slug, place.slug, visit.id)}
                  className="min-w-0 flex-1 group"
                >
                  <p className="truncate font-medium group-hover:text-primary">{place.name}</p>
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

      <section className="mb-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Recent dishes</h2>
          <span className="chip">{recentItems.length}</span>
        </div>
        {recentItems.length === 0 ? (
          <p className="lede">No dishes yet.</p>
        ) : (
          <ul className="tile divide-y divide-border/60 overflow-hidden px-1">
            {recentItems.map(({ item, place, city }) => (
              <li key={item.id} className="row items-center border-0 px-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.name}</p>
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

      <section className="mb-10">
        <h2 className="mb-3 text-2xl sm:text-3xl">Cities</h2>
        <ul className="tile divide-y divide-border/60 overflow-hidden px-1">
          {cityRows.map((city) => (
            <li key={city.id} className="row items-center border-0 px-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{city.name}</p>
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

      <section>
        <h2 className="mb-3 text-2xl sm:text-3xl">Places</h2>
        <ul className="tile divide-y divide-border/60 overflow-hidden px-1">
          {placeRows.map(({ place, city }) => (
            <li key={place.id} className="row items-center border-0 px-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{place.name}</p>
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
