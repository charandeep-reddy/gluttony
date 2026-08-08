import Link from "next/link";
import { getProfile, getUser } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { listMyRooms } from "../actions";
import { DeleteRoomButton } from "../delete-room-button";
import { EmptyState } from "@/components/empty-state";
import { CopyRoomCode } from "@/components/copy-room-code";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Rooms — Gluttony",
  description: "Start a room, share the link, everyone votes. No account needed.",
};

const ROLE_LABEL = {
  host: "Hosting",
  member: "Invited",
  voter: "You voted",
} as const;

/**
 * Open to guests. Someone who arrived through a shared link has a real history
 * here — the rooms they voted in, and any they hosted off their own cookie —
 * and a login wall at this point loses exactly the people the link just brought.
 */
export default async function RoomsPage() {
  const user = await getUser();
  const [profile, rooms] = await Promise.all([
    user ? getProfile(user.id) : Promise.resolve(null),
    listMyRooms(),
  ]);

  const hasGuestRooms = !user && rooms.length > 0;

  return (
    <main className="shell">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          {profile ? (
            <p className="meta mb-2">
              <Link href={profileHref(profile.username)} className="hover:text-primary">
                @{profile.username}
              </Link>
            </p>
          ) : null}
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Rooms</h1>
          <p className="lede mt-3 max-w-md">
            Nobody can decide? Start a room, share the link, watch the votes land.
          </p>
        </div>
        <Link href="/rooms/new" className={cn(buttonVariants())}>
          New room
        </Link>
      </header>

      {rooms.length === 0 ? (
        <EmptyState
          title="No rooms yet"
          description="Add a couple of choices, share the link, and everyone votes — no account needed."
          action={{ href: "/rooms/new", label: "Start a room" }}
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
                  <span className="chip">{ROLE_LABEL[role]}</span>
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

      {hasGuestRooms && (
        <p className="lede mt-8 max-w-md">
          These rooms live on this device.{" "}
          <Link
            href="/login?next=/rooms"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Sign in
          </Link>{" "}
          to keep them and invite people by username.
        </p>
      )}
    </main>
  );
}
