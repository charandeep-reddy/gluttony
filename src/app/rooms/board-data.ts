import { after } from "next/server";
import { getGuestVoterKey, getProfile, type AuthUser } from "@/lib/auth";
import { addPollMember } from "@/db/rooms";
import { listCloseFriends } from "@/db/social";
import { getRoomBoard, listMyGroups } from "./actions";

export type RoomBoardData = {
  room: {
    id: number;
    code: string;
    title: string;
    status: string;
    hostUserId: string;
    showVoters: boolean;
  };
  isHost: boolean;
  isSignedIn: boolean;
  voterKey: string | null;
  showVoters: boolean;
  displayNameHint: string;
  options: {
    optionId: number;
    placeId: number;
    placeName: string;
    placeImage: string | null;
    cityName: string;
    citySlug: string;
    placeSlug: string;
    address: string;
    mapsUrl: string | null;
    votes: number;
    selected: boolean;
    isWinner: boolean;
    voters: { voterKey: string; displayName: string }[];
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

  const isHost = user?.id === board.room.hostUserId;

  const [profile, guestKey, hostGroups, hostCloseFriends] = await Promise.all([
    user ? getProfile(user.id) : Promise.resolve(null),
    user ? Promise.resolve(null as string | null) : getGuestVoterKey(),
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
    voterKey,
    showVoters,
    displayNameHint: profile?.displayName ?? "Guest",
    options: board.options.map((o) => ({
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
    })),
    members,
    groups,
    closeFriends: hostCloseFriends.map((f) => ({
      username: f.username,
      displayName: f.displayName,
    })),
  };
}
