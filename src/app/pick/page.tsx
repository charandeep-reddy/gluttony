import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { PlaceReel, type PickCity, type PickPlace } from "./reel";

export const revalidate = 60;
export const metadata = { title: "Pick a place — Gluttony" };

export default async function PickPage() {
  const rows = await db
    .select({
      city: cities,
      place: places,
    })
    .from(cities)
    .leftJoin(places, eq(places.cityId, cities.id))
    .orderBy(asc(cities.name), asc(places.name));

  const cityMap = new Map<number, PickCity>();
  const placesByCityId: Record<number, PickPlace[]> = {};

  for (const { city, place } of rows) {
    if (!cityMap.has(city.id)) {
      cityMap.set(city.id, { id: city.id, name: city.name, slug: city.slug });
      placesByCityId[city.id] = [];
    }
    if (place) {
      placesByCityId[city.id]!.push({
        id: place.id,
        name: place.name,
        slug: place.slug,
        address: place.address,
        citySlug: city.slug,
      });
    }
  }

  const cityList = [...cityMap.values()];

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">Chance · Tonight</p>
        <h1 className="text-4xl sm:text-5xl">Pick a place</h1>
        <p className="lede mt-4 max-w-md">
          Choose a city, spin the reel. Equal odds for every place — no favorites, no excuses.
        </p>
      </header>

      <div className="pt-8">
        {cityList.length === 0 ? (
          <p className="lede">Add a city and a few places first.</p>
        ) : (
          <PlaceReel cities={cityList} placesByCityId={placesByCityId} />
        )}
      </div>
    </main>
  );
}
