import Link from "next/link";
import { Suspense } from "react";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { getUser, getProfile, getGuestVoterKey, type AuthUser } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { getRoomBoard, getRoomMeta, joinRoomAsMember, listCloseFriends, listMyGroups } from "../actions";
import { RoomBoardSkeleton } from "@/components/page-skeleton";
import { RoomBoard } from "./board";

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { code } = await params;
  const room = await getRoomMeta(code);
  return { title: room ? `${room.title} — Room` : "Room not found" };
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
  const board = await getRoomBoard(code);
  if (!board) notFound();

  const isHost = user?.id === board.room.hostUserId;

  const [profile, guestKey, hostGroups, hostCloseFriends] = await Promise.all([
    user ? getProfile(user.id) : Promise.resolve(null),
    user ? Promise.resolve(null as string | null) : getGuestVoterKey(),
    isHost && user ? listMyGroups(user.id) : Promise.resolve([]),
    isHost && user ? listCloseFriends(user.id) : Promise.resolve([]),
  ]);

  if (user && profile && board.room.status === "open") {
    after(() => {
      void joinRoomAsMember(board.room.id, user.id);
    });
  }

  const voterKey = user?.id ?? guestKey;
  const showVoters = board.room.showVoters;
  const groups = hostGroups.map((g) => ({
    id: g.id,
    name: g.name,
    memberCount: g.members.length,
    members: g.members.map((m) => ({
      username: m.username,
      displayName: m.displayName || m.username,
    })),
  }));

  const mySelected = new Set<number>();
  if (voterKey) {
    for (const v of board.votes) {
      if (v.voterKey === voterKey) mySelected.add(v.optionId);
    }
  }

  const votersByOption = new Map<number, { voterKey: string; displayName: string }[]>();
  if (showVoters) {
    for (const v of board.votes) {
      const list = votersByOption.get(v.optionId) ?? [];
      list.push({ voterKey: v.voterKey, displayName: v.displayName });
      votersByOption.set(v.optionId, list);
    }
  }

  const sorted = [...board.options].sort(
    (a, b) => Number(b.votes) - Number(a.votes) || a.option.sortOrder - b.option.sortOrder,
  );
  const topVotes = sorted.length ? Number(sorted[0]!.votes) : 0;
  const winnerId =
    board.room.status === "closed" && topVotes > 0
      ? (sorted.find((o) => Number(o.votes) === topVotes)?.option.id ?? null)
      : null;

  const members = board.members.map((m) => ({
    username: m.profile?.username ?? "member",
    displayName: m.profile?.displayName ?? "Member",
    role: m.member.role,
  }));

  if (
    user &&
    profile &&
    board.room.status === "open" &&
    !members.some((m) => m.username === profile.username)
  ) {
    members.push({
      username: profile.username,
      displayName: profile.displayName || profile.username,
      role: isHost ? "host" : "member",
    });
  }

  return (
    <RoomBoard
      code={board.room.code}
      roomId={board.room.id}
      status={board.room.status}
      isHost={isHost}
      isSignedIn={!!user}
      guestNeedsName={!user}
      showVoters={showVoters}
      voterKey={voterKey}
      options={board.options.map((o) => ({
        optionId: o.option.id,
        placeId: o.place.id,
        placeName: o.place.name,
        placeImage: o.place.image,
        cityName: o.city.name,
        citySlug: o.city.slug,
        placeSlug: o.place.slug,
        address: o.place.address,
        mapsUrl: o.place.mapsUrl,
        votes: Number(o.votes),
        selected: mySelected.has(o.option.id),
        isWinner: winnerId === o.option.id,
        voters: showVoters ? (votersByOption.get(o.option.id) ?? []) : [],
      }))}
      members={members}
      groups={groups}
      closeFriends={hostCloseFriends.map((f) => ({
        username: f.username,
        displayName: f.displayName,
      }))}
      displayNameHint={profile?.displayName ?? ""}
      title={board.room.title}
    />
  );
}
