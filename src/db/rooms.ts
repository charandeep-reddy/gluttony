import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./client";
import {
  inviteGroupMembers,
  inviteGroups,
  places,
  pollMembers,
  pollOptions,
  pollRooms,
  pollVotes,
  profiles,
} from "./schema";
import { normalizeUsername, resolveVoter } from "@/lib/auth";
import { getCloseFriendIds } from "@/db/social";
import { countSavedPlacesFromList } from "@/db/saved-places";
import { trackEvent } from "@/lib/events";

/**
 * Plain (non-"use server") helpers shared by the `rooms` server actions and the
 * `/api/rooms` route handlers, so both entry points run the exact same logic.
 * Deliberately NOT exported from a "use server" file: `addPollMember` takes a
 * raw `userId`, and every export of a "use server" module becomes a directly
 * client-invokable action, so callers here must authenticate `userId` first.
 */
export async function addPollMember(roomId: number, userId: string) {
  await db
    .insert(pollMembers)
    .values({ roomId, userId, role: "member" })
    .onConflictDoNothing();
}

export type CastVoteInput = {
  roomId: number;
  optionId: number;
  clear: boolean;
  preferredGuestKey: string | null;
};

export type CastVoteResult = { error?: string; ok?: boolean; voterKey?: string };

export async function castVoteCore({
  roomId,
  optionId,
  clear,
  preferredGuestKey,
}: CastVoteInput): Promise<CastVoteResult> {
  if (!Number.isInteger(roomId) || roomId <= 0) return { error: "Invalid room." };
  if (!clear && (!Number.isInteger(optionId) || optionId <= 0)) {
    return { error: "Invalid option." };
  }

  const [room] = await db
    .select({ id: pollRooms.id, status: pollRooms.status })
    .from(pollRooms)
    .where(eq(pollRooms.id, roomId))
    .limit(1);

  if (!room) return { error: "Room not found." };
  if (room.status !== "open") return { error: "Voting is closed." };

  if (!clear) {
    const [option] = await db
      .select({ id: pollOptions.id })
      .from(pollOptions)
      .where(and(eq(pollOptions.id, optionId), eq(pollOptions.roomId, roomId)))
      .limit(1);
    if (!option) return { error: "Option not found." };
  }

  const voter = await resolveVoter(preferredGuestKey);
  const displayName = voter.displayName;

  // One write path: clear any existing vote in this room, then insert unless clearing.
  await db.execute(sql`
    DELETE FROM poll_votes AS pv
    USING poll_options AS po
    WHERE pv.option_id = po.id
      AND po.room_id = ${roomId}
      AND pv.voter_key = ${voter.voterKey}
  `);

  if (!clear) {
    await db.insert(pollVotes).values({
      optionId,
      voterKey: voter.voterKey,
      displayName,
      value: 1,
    });
  }

  await trackEvent("room_vote", {
    userId: voter.userId,
    guestKey: voter.userId ? null : voter.voterKey,
    properties: { roomId, optionId, clear },
  });

  return { ok: true, voterKey: voter.voterKey };
}

export type RoomActionResult = {
  error?: string;
  ok?: boolean;
  code?: string;
  member?: { username: string; displayName: string; role: string };
  members?: { username: string; displayName: string; role: string }[];
  invitedCount?: number;
};

async function memberUserIdsFromOwnedGroups(
  ownerUserId: string,
  groupIds: number[],
): Promise<string[]> {
  const uniqueIds = [...new Set(groupIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (uniqueIds.length === 0) return [];

  const owned = await db
    .select({ id: inviteGroups.id })
    .from(inviteGroups)
    .where(and(eq(inviteGroups.ownerUserId, ownerUserId), inArray(inviteGroups.id, uniqueIds)));
  if (owned.length === 0) return [];

  const ownedIds = owned.map((g) => g.id);
  const rows = await db
    .select({ memberUserId: inviteGroupMembers.memberUserId })
    .from(inviteGroupMembers)
    .where(inArray(inviteGroupMembers.groupId, ownedIds));

  return [...new Set(rows.map((r) => r.memberUserId))];
}

function roomCode(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export type CreateRoomInput = {
  userId: string;
  username: string;
  title: string;
  placeIds: number[];
  inviteUsernamesRaw: string;
  groupIds: number[];
  inviteCloseFriends: boolean;
  showVoters: boolean;
};

export async function createRoomCore(input: CreateRoomInput): Promise<RoomActionResult> {
  const { userId, username, showVoters } = input;
  const title = input.title.trim();
  if (!title) return { error: "Give the room a title." };

  const uniquePlaces = [...new Set(input.placeIds)];
  if (uniquePlaces.length < 2) return { error: "Pick at least two places." };

  const found = await db.select({ id: places.id }).from(places).where(inArray(places.id, uniquePlaces));
  if (found.length !== uniquePlaces.length) {
    return { error: "One or more places were not found." };
  }

  const inviteNames = input.inviteUsernamesRaw
    .split(/[\s,]+/)
    .map(normalizeUsername)
    .filter(Boolean);

  let code = roomCode();
  for (let i = 0; i < 5; i++) {
    const [clash] = await db.select({ id: pollRooms.id }).from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
    if (!clash) break;
    code = roomCode();
  }

  const [room] = await db
    .insert(pollRooms)
    .values({ code, title, hostUserId: userId, status: "open", showVoters })
    .returning();

  await db.insert(pollMembers).values({ roomId: room.id, userId, role: "host" });

  await db.insert(pollOptions).values(
    uniquePlaces.map((placeId, i) => ({ roomId: room.id, placeId, sortOrder: i })),
  );

  const inviteUserIds = new Set<string>();

  const inviteUsernames = [...new Set(inviteNames)].filter((u) => u !== username);
  if (inviteUsernames.length > 0) {
    const invitees = await db
      .select()
      .from(profiles)
      .where(inArray(profiles.username, inviteUsernames));
    for (const invitee of invitees) {
      if (invitee.userId !== userId) inviteUserIds.add(invitee.userId);
    }
  }

  const fromGroups = await memberUserIdsFromOwnedGroups(userId, input.groupIds);
  for (const id of fromGroups) {
    if (id !== userId) inviteUserIds.add(id);
  }

  if (input.inviteCloseFriends) {
    const cfIds = await getCloseFriendIds(userId);
    for (const id of cfIds) {
      if (id !== userId) inviteUserIds.add(id);
    }
  }

  if (inviteUserIds.size > 0) {
    await db
      .insert(pollMembers)
      .values([...inviteUserIds].map((id) => ({ roomId: room.id, userId: id, role: "member" as const })))
      .onConflictDoNothing();
  }

  const savedPlaceCount = await countSavedPlacesFromList(userId, uniquePlaces);

  await trackEvent("room_created", {
    userId,
    properties: {
      roomId: room.id,
      code: room.code,
      placeCount: uniquePlaces.length,
      inviteCount: inviteUserIds.size,
      fromSavedCount: savedPlaceCount,
    },
  });

  return { ok: true, code: room.code };
}

export async function inviteByUsernameCore(
  userId: string,
  username: string,
  code: string,
  targetUsernameRaw: string,
): Promise<RoomActionResult> {
  const targetUsername = normalizeUsername(targetUsernameRaw);
  if (!code || !targetUsername) return { error: "Username required." };
  if (targetUsername === username) return { error: "You are already in this room." };

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== userId) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const [invitee] = await db.select().from(profiles).where(eq(profiles.username, targetUsername)).limit(1);
  if (!invitee) return { error: "No user with that username." };

  await db
    .insert(pollMembers)
    .values({ roomId: room.id, userId: invitee.userId, role: "member" })
    .onConflictDoNothing();

  return {
    ok: true,
    member: { username: invitee.username, displayName: invitee.displayName, role: "member" },
  };
}

export async function inviteGroupCore(
  userId: string,
  code: string,
  groupId: number,
): Promise<RoomActionResult> {
  if (!code || !Number.isInteger(groupId) || groupId <= 0) return { error: "Pick a group." };

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== userId) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const memberIds = await memberUserIdsFromOwnedGroups(userId, [groupId]);
  const inviteIds = memberIds.filter((id) => id !== userId);
  if (inviteIds.length === 0) return { error: "That group has no members to invite." };

  await db
    .insert(pollMembers)
    .values(inviteIds.map((id) => ({ roomId: room.id, userId: id, role: "member" as const })))
    .onConflictDoNothing();

  const invited = await db
    .select({ username: profiles.username, displayName: profiles.displayName })
    .from(profiles)
    .where(inArray(profiles.userId, inviteIds))
    .orderBy(asc(profiles.username));

  return {
    ok: true,
    invitedCount: invited.length,
    members: invited.map((m) => ({ username: m.username, displayName: m.displayName, role: "member" })),
  };
}

export async function inviteCloseFriendsCore(
  userId: string,
  code: string,
): Promise<RoomActionResult> {
  if (!code) return { error: "Missing room." };

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== userId) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const friendIds = (await getCloseFriendIds(userId)).filter((id) => id !== userId);
  if (friendIds.length === 0) {
    return { error: "No close friends to invite. Add some in Settings." };
  }

  await db
    .insert(pollMembers)
    .values(friendIds.map((id) => ({ roomId: room.id, userId: id, role: "member" as const })))
    .onConflictDoNothing();

  const invited = await db
    .select({ username: profiles.username, displayName: profiles.displayName })
    .from(profiles)
    .where(inArray(profiles.userId, friendIds))
    .orderBy(asc(profiles.username));

  return {
    ok: true,
    invitedCount: invited.length,
    members: invited.map((m) => ({ username: m.username, displayName: m.displayName, role: "member" })),
  };
}

export async function closeRoomCore(userId: string, code: string): Promise<RoomActionResult> {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || room.hostUserId !== userId) {
    return { error: "Only the host can close this room." };
  }
  if (room.status !== "open") return { error: "Room is already closed." };

  const roomOptionIds = db.select({ id: pollOptions.id }).from(pollOptions).where(eq(pollOptions.roomId, room.id));
  const [voteStats] = await db
    .select({ voterCount: sql<number>`count(distinct ${pollVotes.voterKey})` })
    .from(pollVotes)
    .where(inArray(pollVotes.optionId, roomOptionIds));

  await db.update(pollRooms).set({ status: "closed" }).where(eq(pollRooms.id, room.id));
  await trackEvent("room_closed", {
    userId,
    properties: { roomId: room.id, code, voterCount: Number(voteStats?.voterCount ?? 0) },
  });

  return { ok: true, code };
}

export async function deleteRoomCore(userId: string, code: string): Promise<RoomActionResult> {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || room.hostUserId !== userId) {
    return { error: "Only the host can delete this room." };
  }
  await db.delete(pollRooms).where(eq(pollRooms.id, room.id));
  return { ok: true };
}
