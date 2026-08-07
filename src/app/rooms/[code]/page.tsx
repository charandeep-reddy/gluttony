import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getUser, getProfile, type AuthUser } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { getRoomMeta } from "../actions";
import { getRoomBoardData } from "../board-data";
import { RoomBoardSkeleton } from "@/components/page-skeleton";
import { RoomBoard } from "./board";

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { code } = await params;
  const room = await getRoomMeta(code);
  if (!room) return { title: "Room not found" };
  return {
    title: `${room.title} — Room`,
    description: `Join room ${room.code} on Gluttony and cast your vote.`,
    openGraph: {
      title: room.title,
      description: `Join room ${room.code} on Gluttony and cast your vote.`,
    },
  };
}

export default async function RoomPage({ params }: PageProps) {
  const { code } = await params;
  const [room, user] = await Promise.all([getRoomMeta(code), getUser()]);
  if (!room) notFound();

  const isHost = user?.id === room.hostUserId;
  const hostProfile = await getProfile(room.hostUserId);

  return (
    <main className="shell">
      <header className="mb-2">
        <nav className="crumb mb-5" aria-label="Breadcrumb">
          <Link href="/rooms">Rooms</Link>
          <span className="crumb-sep" aria-hidden>
            ·
          </span>
          <span className="font-mono text-xs tracking-wide text-muted-foreground">
            {room.code}
          </span>
        </nav>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className={room.status === "open" ? "chip-live" : "chip"}>
            {room.status === "open" ? "Live" : "Closed"}
          </span>
          {isHost && <span className="chip-accent">You’re hosting</span>}
        </div>

        <h1 className="break-words text-3xl font-bold tracking-tight sm:text-5xl">{room.title}</h1>
        <p className="lede mt-3 max-w-md">
          {room.status === "open"
            ? "Pick one place. Live percentages for everyone at the table."
            : "Voting is closed — here’s how the table landed."}
          {room.showVoters ? " Names show with each pick." : null}
        </p>
        {hostProfile && !isHost && (
          <p className="meta mt-2">
            Hosted by{" "}
            <Link
              href={profileHref(hostProfile.username)}
              className="font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
            >
              @{hostProfile.username}
            </Link>
          </p>
        )}
      </header>

      <Suspense fallback={<RoomBoardSkeleton />}>
        <RoomBoardSection code={code} user={user} />
      </Suspense>
    </main>
  );
}

async function RoomBoardSection({
  code,
  user,
}: {
  code: string;
  user: AuthUser | null;
}) {
  const data = await getRoomBoardData(code, user);
  if (!data) notFound();

  return (
    <RoomBoard
      code={data.room.code}
      roomId={data.room.id}
      status={data.room.status}
      isHost={data.isHost}
      isSignedIn={data.isSignedIn}
      showVoters={data.showVoters}
      voterKey={data.voterKey}
      options={data.options}
      members={data.members}
      groups={data.groups}
      closeFriends={data.closeFriends}
      displayNameHint={data.displayNameHint}
      title={data.room.title}
    />
  );
}
