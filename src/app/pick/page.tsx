import { getPickCatalog } from "@/db/queries";
import { getUser, getProfile } from "@/lib/auth";
import { getCircleRatedPlaces, getUserRatedPlaces } from "@/db/social";
import { EmptyState } from "@/components/empty-state";
import { PlaceReel, type PickCity, type PickPlace } from "./reel";

export const metadata = { title: "Pick a place — Gluttony" };

type PageProps = {
  searchParams: Promise<{ mode?: string }>;
};

export default async function PickPage({ searchParams }: PageProps) {
  const [{ mode }, catalog, user] = await Promise.all([
    searchParams,
    getPickCatalog(),
    getUser(),
  ]);
  const profile = user ? await getProfile(user.id) : null;
  const isPro = !!profile?.isPro;
  const askedRated = mode === "rated";
  const wantRated = askedRated && isPro && !!user;
  const deniedRated = askedRated && !wantRated;

  const cityMap = new Map<number, PickCity>();
  const placesByCityId: Record<number, PickPlace[]> = {};

  if (wantRated && user) {
    const [mine, circle] = await Promise.all([
      getUserRatedPlaces(user.id, 4),
      getCircleRatedPlaces(user.id, 4),
    ]);
    const seen = new Set<number>();
    for (const row of [...mine, ...circle]) {
      if (seen.has(row.place.id)) continue;
      seen.add(row.place.id);
      if (!cityMap.has(row.city.id)) {
        cityMap.set(row.city.id, {
          id: row.city.id,
          name: row.city.name,
          slug: row.city.slug,
        });
        placesByCityId[row.city.id] = [];
      }
      placesByCityId[row.city.id]!.push({
        id: row.place.id,
        name: row.place.name,
        slug: row.place.slug,
        address: row.place.address,
        citySlug: row.city.slug,
        image: row.place.image,
      });
    }
  } else {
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
          {wantRated
            ? "From your 4★+ and your circle — still random, less regret."
            : "Equal odds for every place — no favorites, no excuses."}
        </p>
        {deniedRated && (
          <p className="mt-4 rounded-xl border border-border bg-secondary/60 px-4 py-3 text-sm text-muted-foreground">
            4★ Pick is a Pro perk. Spinning all places instead
            {!user ? (
              <>
                {" — "}
                <a href="/login?next=/pick?mode=rated" className="font-medium text-primary hover:underline">
                  sign in
                </a>
              </>
            ) : (
              <>
                {" — "}
                <a href="/profile" className="font-medium text-primary hover:underline">
                  see Pro on your profile
                </a>
              </>
            )}
            .
          </p>
        )}
        {isPro && (
          <p className="mt-4 text-sm">
            {wantRated ? (
              <a href="/pick" className="font-medium text-primary hover:underline">
                Spin all places →
              </a>
            ) : (
              <a href="/pick?mode=rated" className="font-medium text-primary hover:underline">
                Pro: spin 4★+ only →
              </a>
            )}
          </p>
        )}
      </header>

      {cityList.length === 0 ? (
        <EmptyState
          title={wantRated ? "No highly rated places yet" : "Nothing to spin yet"}
          description={
            wantRated
              ? "Log a few 4★+ visits, or follow friends whose taste you trust."
              : "Add a city and a few places first."
          }
          action={{
            href: wantRated ? "/admin/visit/new" : "/admin/places/new",
            label: wantRated ? "Log a visit" : "Add a place",
          }}
        />
      ) : (
        <PlaceReel cities={cityList} placesByCityId={placesByCityId} />
      )}
    </main>
  );
}
