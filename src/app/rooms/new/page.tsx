import { requireProfile } from "@/lib/auth";
import { listMyGroups, placesForPicker } from "../actions";
import { NewRoomForm } from "./form";
import { PathCrumbs } from "@/components/path-crumbs";

export const metadata = { title: "New room — Gluttony" };

export default async function NewRoomPage() {
  const [{ user, profile }, placeRows] = await Promise.all([
    requireProfile(),
    placesForPicker(),
  ]);
  const groups = await listMyGroups(user.id);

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
          Name the night, pick at least two places from the journal, invite usernames or groups.
        </p>
      </header>
      <NewRoomForm
        selfUsername={profile.username}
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
      />
    </main>
  );
}
