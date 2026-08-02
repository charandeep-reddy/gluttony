import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { PathCrumbs } from "@/components/path-crumbs";
import { VisitForm } from "./form";

export const metadata = { title: "Log visit — Desk" };

export default async function NewVisitPage() {
  const [cityRows, placeRows] = await Promise.all([
    db.select().from(cities).orderBy(asc(cities.name)),
    db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(asc(places.name)),
  ]);

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "Log visit" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Log a visit</h1>
        <p className="lede mt-3">
          Pick an existing place or create one, then note the visit and dishes.
        </p>
      </header>

      <VisitForm
        cities={cityRows}
        places={placeRows.map(({ place, city }) => ({
          id: place.id,
          name: place.name,
          cityName: city.name,
        }))}
      />
    </main>
  );
}
