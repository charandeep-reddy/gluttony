import { asc } from "drizzle-orm";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { getProfile, getUser } from "@/lib/auth";
import { listUserSavedPlaces } from "@/db/saved-places";
import { listCloseFriends } from "@/db/social";
import { listMyGroups, placesForPicker } from "../actions";
import { NewRoomForm } from "./form";
import { PathCrumbs } from "@/components/path-crumbs";

export const metadata = {
  title: "New room — Gluttony",
  description: "Start a poll room — no account needed. Share the link, everyone votes.",
};

const EMPTY = {
  places: [] as { id: number; name: string; cityId: number; cityName: string }[],
  cities: [] as { id: number; name: string }[],
  groups: [] as { id: number; name: string; memberCount: number }[],
  closeFriendsCount: 0,
  savedPlaces: [] as { id: number; name: string; cityId: number; cityName: string }[],
};

/**
 * Deliberately not gated behind `requireProfile()`. Anyone can start a room —
 * that's the entire share loop: someone opens a link, votes, and starts their
 * own before they've decided whether they want an account. The room is hosted
 * against their `poll_voter` cookie until they sign in (see claimGuestRooms).
 */
export default async function NewRoomPage({ searchParams }: { searchParams: Promise<{ placeId?: string }> }) {
  const requestedId = Number((await searchParams).placeId);
  const [placeRows, cityRows] = await Promise.all([placesForPicker(), db.select({ id: cities.id, name: cities.name }).from(cities).orderBy(asc(cities.name))]);
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  // The catalog is public; social lists and saved places remain user-scoped.
  const data = profile
    ? await (async () => {

        const [groups, closeFriends, savedRows] = await Promise.all([
          listMyGroups(),
          listCloseFriends(user!.id),
          listUserSavedPlaces(user!.id, 50),
        ]);
        return {
          places: placeRows.map(({ place, cityName }) => ({
            id: place.id,
            name: place.name,
            cityId: place.cityId,
            cityName,
          })),
          cities: cityRows,
          groups: groups.map((g) => ({
            id: g.id,
            name: g.name,
            memberCount: g.members.length,
          })),
          closeFriendsCount: closeFriends.length,
          savedPlaces: savedRows.map(({ place, city }) => ({
            id: place.id,
            name: place.name,
            cityId: place.cityId,
            cityName: city.name,
          })),
        };
      })()
    : { ...EMPTY, places: placeRows.map(({ place, cityName }) => ({ id: place.id, name: place.name, cityId: place.cityId, cityName })), cities: cityRows };

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Rooms", href: "/rooms" },
            { label: "New" },
          ]}
        />
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">New room</h1>
        <p className="lede mt-3 max-w-md">
          {profile
            ? "Name it, add at least two choices, and share the link. Pull in journal places or invite people if you want."
            : "Name it, add at least two choices, share the link. No account needed — sign in later to keep it."}
        </p>
      </header>
      <NewRoomForm
        initialPlaceId={placeRows.some(({ place }) => place.id === requestedId) ? requestedId : undefined}
        signedIn={!!profile}
        selfUsername={profile?.username ?? null}
        cities={data.cities}
        closeFriendsCount={data.closeFriendsCount}
        groups={data.groups}
        places={data.places}
        savedPlaces={data.savedPlaces}
      />
    </main>
  );
}
