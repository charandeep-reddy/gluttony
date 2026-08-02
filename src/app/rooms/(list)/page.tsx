import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, requireUser } from "@/lib/auth";
import { listMyRooms } from "../actions";

export const metadata = { title: "Rooms — Gluttony" };

export default async function RoomsPage() {
  const user = await requireUser();
  const [profile, rooms] = await Promise.all([
    getProfile(user.id),
    listMyRooms(user.id),
  ]);
  if (!profile) redirect("/onboarding/username");

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">@{profile.username}</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">Rooms</h1>
            <p className="lede mt-4 max-w-md">
              Start a poll, invite friends by username, decide where to eat.
            </p>
          </div>
          <Link
            href="/rooms/new"
            className="stamp border-foreground bg-foreground text-background hover:bg-primary hover:border-primary"
          >
            New room
          </Link>
        </div>
      </header>

      {rooms.length === 0 ? (
        <p className="lede py-10">No rooms yet. Create one and invite the crew.</p>
      ) : (
        <ul className="pt-2">
          {rooms.map(({ room, role }) => (
            <li key={room.id}>
              <Link href={`/rooms/${room.code}`} className="row group">
                <div className="min-w-0">
                  <p className="truncate text-base group-hover:text-primary sm:text-lg">
                    {room.title}
                  </p>
                  <p className="meta mt-1">
                    {room.status}
                    {" · "}
                    {role}
                    {" · "}
                    {room.code}
                  </p>
                </div>
                <span className="meta shrink-0 pt-1">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
