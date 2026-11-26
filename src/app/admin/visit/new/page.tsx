import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { isCreatorEmail, requireUser } from "@/lib/auth";
import { getRecentPlaceIdsForUser } from "@/db/queries";
import { PathCrumbs } from "@/components/path-crumbs";
import { VisitForm } from "./form";

export const metadata = { title: "Log visit — Your journal" };

type PageProps = {
  searchParams: Promise<{ placeId?: string }>;
};

export default async function NewVisitPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const [{ placeId: placeIdRaw }, cityRows, placeRows, recentPlaceIds] = await Promise.all([
    searchParams,
    db.select().from(cities).orderBy(asc(cities.name)),
    db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(asc(places.name)),
    getRecentPlaceIdsForUser(user.id),
  ]);

  const defaultPlaceId = placeIdRaw ? Number(placeIdRaw) : undefined;
  const recentSet = new Set(recentPlaceIds);
  const mappedPlaces = placeRows.map(({ place, city }) => ({
    id: place.id,
    name: place.name,
    cityName: city.name,
  }));
  const sortedPlaces = [
    ...mappedPlaces.filter((p) => recentSet.has(p.id)),
    ...mappedPlaces.filter((p) => !recentSet.has(p.id)),
  ];

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "Log visit" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Log a visit</h1>
        <p className="lede mt-3">
          Record a place you visited. Rating, notes and dishes are optional.
        </p>
      </header>

      <VisitForm
        cities={cityRows}
        places={sortedPlaces}
        recentPlaceIds={recentPlaceIds}
        canPostPhotos={isCreatorEmail(user.email)}
        defaultPlaceId={
          defaultPlaceId != null && Number.isInteger(defaultPlaceId) ? defaultPlaceId : undefined
        }
      />
    </main>
  );
}
