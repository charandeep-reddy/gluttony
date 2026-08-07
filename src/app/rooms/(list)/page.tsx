import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile, requireUser } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { listMyRooms } from "../actions";
import { DeleteRoomButton } from "../delete-room-button";
import { EmptyState } from "@/components/empty-state";
import { CopyRoomCode } from "@/components/copy-room-code";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Rooms — Gluttony",
  description: "Your poll rooms — invite friends and decide together.",
};

export default async function RoomsPage() {
  const user = await requireUser();
  const [profile, rooms] = await Promise.all([
    getProfile(user.id),
    listMyRooms(),
  ]);
  if (!profile) redirect("/onboarding/username");

  return (
    <main className="shell">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="meta mb-2">
            <Link href={profileHref(profile.username)} className="hover:text-primary">
              @{profile.username}
            </Link>
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Rooms</h1>
          <p className="lede mt-3 max-w-md">
            Invite the crew when nobody can decide.
          </p>
        </div>
        <Link href="/rooms/new" className={cn(buttonVariants())}>
          New room
        </Link>
      </header>

      {rooms.length === 0 ? (
        <EmptyState
          title="No rooms yet"
          description="Invite the crew when nobody can decide."
          action={{ href: "/rooms/new", label: "Create a room" }}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rooms.map(({ room, role }) => (
            <li key={room.id} className="tile relative flex min-w-0 items-center gap-3 p-4 sm:p-5">
              <Link href={`/rooms/${room.code}`} prefetch className="min-w-0 flex-1 group">
                <p className="truncate font-heading text-lg font-semibold group-hover:text-primary">
                  {room.title}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={room.status === "open" ? "chip-live" : "chip"}>
                    {room.status === "open" ? "Open · voting" : "Closed · winner picked"}
                  </span>
                  <span className="chip">{role}</span>
                  <CopyRoomCode code={room.code} />
                </div>
              </Link>
              {role === "host" && (
                <DeleteRoomButton code={room.code} title={room.title} size="sm" />
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
