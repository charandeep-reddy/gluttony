import { asc } from "drizzle-orm";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { requireProfile } from "@/lib/auth";
import { listUserSavedPlaces } from "@/db/saved-places";
import { listCloseFriends } from "@/db/social";
import { listMyGroups, placesForPicker } from "../actions";
import { NewRoomForm } from "./form";
import { PathCrumbs } from "@/components/path-crumbs";

export const metadata = {
  title: "New room — Gluttony",
  description: "Start a poll room — invite by username, close friends or groups.",
};

export default async function NewRoomPage() {
  const [{ user, profile }, placeRows, cityRows] = await Promise.all([
    requireProfile(),
    placesForPicker(),
    db.select({ id: cities.id, name: cities.name }).from(cities).orderBy(asc(cities.name)),
  ]);
  const [groups, closeFriends, savedRows] = await Promise.all([
    listMyGroups(),
    listCloseFriends(user.id),
    listUserSavedPlaces(user.id, 50),
  ]);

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
          Name the night, pick at least two places, invite usernames, Close friends, or
          groups. Add a place here if it’s not in the journal yet.
        </p>
      </header>
      <NewRoomForm
        selfUsername={profile.username}
        cities={cityRows}
        closeFriendsCount={closeFriends.length}
        groups={groups.map((g) => ({
          id: g.id,
          name: g.name,
          memberCount: g.members.length,
        }))}
        places={placeRows.map(({ place, cityName }) => ({
          id: place.id,
          name: place.name,
          cityId: place.cityId,
          cityName,
        }))}
        savedPlaces={savedRows.map(({ place, city }) => ({
          id: place.id,
          name: place.name,
          cityId: place.cityId,
          cityName: city.name,
        }))}
      />
    </main>
  );
}
