import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { VisitForm } from "./form";

export const metadata = { title: "Log visit — Admin" };

export default async function NewVisitPage() {
  await requireUser();

  const [cityRows, placeRows] = await Promise.all([
    db.select().from(cities).orderBy(asc(cities.name)),
    db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(asc(places.name)),
  ]);

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/admin">Desk</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">Log visit</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">Log a visit</h1>
        <p className="lede mt-4 max-w-md">
          Pick an existing place or create one, then note the visit and dishes.
        </p>
      </header>

      <div className="pt-8">
        <VisitForm
          cities={cityRows}
          places={placeRows.map(({ place, city }) => ({
            id: place.id,
            name: place.name,
            cityName: city.name,
          }))}
        />
      </div>
    </main>
  );
}
