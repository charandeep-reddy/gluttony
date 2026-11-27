import { after } from "next/server";
import { getGuestVoterKey, getProfile, ownsRoom, type AuthUser } from "@/lib/auth";
import { voterAlias } from "@/lib/guest-session";
import { addPollMember } from "@/db/rooms";
import { listCloseFriends } from "@/db/social";
import { getRoomBoard } from "@/db/room-board";
import { listMyGroups } from "./actions";

export type RoomBoardData = {
  room: {
    id: number;
    code: string;
    title: string;
    status: string;
    hostUserId: string | null;
    showVoters: boolean;
  };
  isHost: boolean;
  isSignedIn: boolean;
  /** This viewer's per-room alias; null until a guest has a session. */
  voterId: string | null;
  showVoters: boolean;
  displayNameHint: string;
  options: {
    optionId: number;
    /** What the option is called — a place's name, or the host's free text. */
    label: string;
    /** Null for free-text options; only place-backed ones get maps/journal links. */
    place: {
      id: number;
      image: string | null;
      cityName: string;
      citySlug: string;
      slug: string;
      address: string;
      mapsUrl: string | null;
    } | null;
    votes: number;
    selected: boolean;
    isWinner: boolean;
    tied: boolean;
    voters: { voterId: string; displayName: string }[];
  }[];
  members: { username: string; displayName: string; role: string }[];
  groups: {
    id: number;
    name: string;
    memberCount: number;
    members: { username: string; displayName: string }[];
  }[];
  closeFriends: { username: string; displayName: string }[];
};

/**
 * Shared by the room page (server component) and `/api/rooms/[code]` (JSON
 * route handler) so both surfaces render the exact same board state.
 */
export async function getRoomBoardData(
  code: string,
  user: AuthUser | null,
): Promise<RoomBoardData | null> {
  const board = await getRoomBoard(code);
  if (!board) return null;

  // A guest host is identified by their `poll_voter` cookie, so the guest key
  // has to be read before we can know whether this visitor owns the room.
  const [profile, guestKey] = await Promise.all([
    user ? getProfile(user.id) : Promise.resolve(null),
    user ? Promise.resolve(null as string | null) : getGuestVoterKey(),
  ]);

  const host = user
    ? ({ userId: user.id, guestKey: null } as const)
    : guestKey
      ? ({ userId: null, guestKey } as const)
      : null;
  const isHost = ownsRoom(board.room, host);

  // Invite pickers are user-only features — a guest host has no social graph.
  const [hostGroups, hostCloseFriends] = await Promise.all([
    isHost && user ? listMyGroups() : Promise.resolve([]),
    isHost && user ? listCloseFriends(user.id) : Promise.resolve([]),
  ]);

  if (user && profile && board.room.status === "open") {
    after(() => {
      void addPollMember(board.room.id, user.id);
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

  const votersByOption = new Map<number, { voterId: string; displayName: string }[]>();
  if (showVoters) {
    for (const v of board.votes) {
      const list = votersByOption.get(v.optionId) ?? [];
      list.push({ voterId: voterAlias(v.voterKey, board.room.id), displayName: v.displayName });
      votersByOption.set(v.optionId, list);
    }
  }

  const sorted = [...board.options].sort(
    (a, b) => Number(b.votes) - Number(a.votes) || a.option.sortOrder - b.option.sortOrder,
  );
  const topVotes = sorted.length ? Number(sorted[0]!.votes) : 0;
  // A closed plan has a winner only when exactly one choice leads. Equal top
  // scores are a tie: nothing is picked for the group.
  const leaders =
    board.room.status === "closed" && topVotes > 0
      ? sorted.filter((o) => Number(o.votes) === topVotes)
      : [];
  const winnerId = leaders.length === 1 ? leaders[0]!.option.id : null;
  const tiedIds = new Set(leaders.length > 1 ? leaders.map((o) => o.option.id) : []);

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

  return {
    room: {
      id: board.room.id,
      code: board.room.code,
      title: board.room.title,
      status: board.room.status,
      hostUserId: board.room.hostUserId,
      showVoters: board.room.showVoters,
    },
    isHost,
    isSignedIn: !!user,
    voterId: voterKey ? voterAlias(voterKey, board.room.id) : null,
    showVoters,
    displayNameHint: profile?.displayName ?? "Guest",
    options: board.options.map((o) => ({
      optionId: o.option.id,
      // The CHECK constraint guarantees exactly one of place/label is set, so
      // the fallback is unreachable — it just keeps the type honest.
      label: o.place?.name ?? o.option.label ?? "Option",
      place:
        o.place && o.city
          ? {
              id: o.place.id,
              image: o.place.image,
              cityName: o.city.name,
              citySlug: o.city.slug,
              slug: o.place.slug,
              address: o.place.address,
              mapsUrl: o.place.mapsUrl,
            }
          : null,
      votes: Number(o.votes),
      selected: mySelected.has(o.option.id),
      isWinner: winnerId === o.option.id,
      tied: tiedIds.has(o.option.id),
      voters: showVoters ? (votersByOption.get(o.option.id) ?? []) : [],
    })),
    members,
    groups,
    closeFriends: hostCloseFriends.map((f) => ({
      username: f.username,
      displayName: f.displayName,
    })),
  };
}
