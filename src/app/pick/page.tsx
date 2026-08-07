import { getPickCatalog } from "@/db/queries";
import { EmptyState } from "@/components/empty-state";
import { PlaceReel, type PickCity, type PickPlace } from "./reel";

export const metadata = {
  title: "Pick a place — Gluttony",
  description: "Spin for dinner — equal odds for every place in the journal.",
};

export default async function PickPage() {
  const catalog = await getPickCatalog();

  const cityMap = new Map<number, PickCity>();
  const placesByCityId: Record<number, PickPlace[]> = {};

  for (const { city, place } of catalog) {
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
        image: place.image,
      });
    }
  }

  const cityList = [...cityMap.values()];

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8 text-center sm:mb-10">
        <p className="meta mb-3">Chance · Tonight</p>
        <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
          Spin for dinner
        </h1>
        <p className="lede mx-auto mt-4 max-w-md">
          Equal odds for every place — no favorites, no excuses.
        </p>
      </header>

      {cityList.length === 0 ? (
        <EmptyState
          title="Nothing to spin yet"
          description="Add a city and a few places first."
          action={{
            href: "/admin/places/new",
            label: "Add a place",
          }}
        />
      ) : (
        <PlaceReel cities={cityList} placesByCityId={placesByCityId} />
      )}
    </main>
  );
}
