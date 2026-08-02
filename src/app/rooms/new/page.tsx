import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { placesForPicker } from "../actions";
import { NewRoomForm } from "./form";

export const metadata = { title: "New room — Gluttony" };

export default async function NewRoomPage() {
  const [{ profile }, placeRows] = await Promise.all([requireProfile(), placesForPicker()]);

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/rooms">Rooms</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">New</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">New room</h1>
        <p className="lede mt-4 max-w-md">
          Name the night, pick places from the journal, invite usernames (optional).
        </p>
      </header>
      <div className="pt-8">
        <NewRoomForm
          selfUsername={profile.username}
          places={placeRows.map(({ place, cityName }) => ({
            id: place.id,
            name: place.name,
            cityName,
          }))}
        />
      </div>
    </main>
  );
}
