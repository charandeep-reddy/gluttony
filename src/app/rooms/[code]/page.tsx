import Link from "next/link";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { getUser, getProfile, getGuestVoterKey } from "@/lib/auth";
import { getRoomBoard, getRoomMeta, joinRoomAsMember, listMyGroups } from "../actions";
import { RoomBoard } from "./board";

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { code } = await params;
  const room = await getRoomMeta(code);
  return { title: room ? `${room.title} — Room` : "Room not found" };
}

export default async function RoomPage({ params }: PageProps) {
  const { code } = await params;
  const [board, user] = await Promise.all([getRoomBoard(code), getUser()]);
  if (!board) notFound();

  const isHost = user?.id === board.room.hostUserId;

  const [profile, guestKey, hostGroups] = await Promise.all([
    user ? getProfile(user.id) : Promise.resolve(null),
    user ? Promise.resolve(null as string | null) : getGuestVoterKey(),
    isHost && user ? listMyGroups(user.id) : Promise.resolve([]),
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

  // Join runs after response; still show the signed-in user in the member list now.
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
    <main className="shell">
      <header className="mb-2">
        <nav className="crumb mb-4" aria-label="Breadcrumb">
          <Link href="/rooms">Rooms</Link>
          <span className="crumb-sep" aria-hidden>
            ·
          </span>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary font-mono">
            {board.room.code}
          </span>
        </nav>
        <div className="mb-3 flex flex-wrap gap-2">
          <span className={board.room.status === "open" ? "chip-live" : "chip"}>
            {board.room.status}
          </span>
          {board.hostProfile && (
            <span className="chip">host @{board.hostProfile.username}</span>
          )}
          {isHost && <span className="chip-accent">You’re host</span>}
          {showVoters && <span className="chip">voters visible</span>}
        </div>
        <h1 className="break-words text-3xl font-bold tracking-tight sm:text-5xl">{board.room.title}</h1>
        <p className="lede mt-3 max-w-md">
          Pick one place. Live percentages for everyone at the table.
        </p>
      </header>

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
          placeName: o.place.name,
          placeImage: o.place.image,
          cityName: o.city.name,
          address: o.place.address,
          votes: Number(o.votes),
          selected: mySelected.has(o.option.id),
          isWinner: winnerId === o.option.id,
          voters: showVoters ? (votersByOption.get(o.option.id) ?? []) : [],
        }))}
        members={members}
        groups={groups}
        displayNameHint={profile?.displayName ?? ""}
        title={board.room.title}
      />
    </main>
  );
}
