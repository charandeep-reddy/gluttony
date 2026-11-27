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
import { normalizeUsername, ownsRoom, resolveVoter, type RoomHost } from "@/lib/auth";
import { getCloseFriendIds } from "@/db/social";
import { countSavedPlacesFromList } from "@/db/saved-places";
import { trackEvent } from "@/lib/events";
import { rateLimit } from "@/lib/rate-limit";
import { voterAlias } from "@/lib/guest-session";
import { sendVoteBroadcast } from "@/lib/realtime";

// Vote casting is open to guests by design (no login, no CAPTCHA) — the only
// per-voter identity is a self-declared UUID, so a script can mint unlimited
// "voters". This can't fully stop that without adding real friction, but it
// caps the blast radius: scoped per (IP, room) so one shared campus/office IP
// voting heavily in ONE room doesn't collide with its other traffic, and set
// high enough (200/min combined) that a real lecture hall's opening rush of
// votes clears it — a scripted flood generating thousands of votes/sec won't.
//
// rate-limit.ts is in-memory and per-process — with pm2 running N instances,
// each instance only sees roughly 1/N of a given IP's requests (round-robin),
// so the per-instance ceiling must be the combined target divided by N or the
// effective limit silently multiplies. Bump PM2_INSTANCE_COUNT when you change
// `pm2 start ... -i N` in production; there's no way to read pm2's actual
// instance count from inside the process, so this must be kept in sync by hand.
const VOTE_LIMIT_COMBINED = 200;
const PM2_INSTANCE_COUNT = 2;
const VOTE_LIMIT = Math.ceil(VOTE_LIMIT_COMBINED / PM2_INSTANCE_COUNT);
const VOTE_WINDOW_MS = 60_000;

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
  ip: string;
};

export type CastVoteResult = {
  error?: string;
  ok?: boolean;
  /** Per-room public alias of the caller — never the credential behind it. */
  voterId?: string;
  code?: "rate_limited";
};

export async function castVoteCore({
  roomId,
  optionId,
  clear,
  ip,
}: CastVoteInput): Promise<CastVoteResult> {
  if (!Number.isInteger(roomId) || roomId <= 0) return { error: "Invalid room." };
  if (!clear && (!Number.isInteger(optionId) || optionId <= 0)) {
    return { error: "Invalid option." };
  }

  const { allowed } = rateLimit(`vote:${ip}:${roomId}`, VOTE_LIMIT, VOTE_WINDOW_MS);
  if (!allowed) {
    return { error: "Too many votes from this network — try again in a minute.", code: "rate_limited" };
  }

  // Room existence/status AND option-belongs-to-room in one round trip
  // (was two separate queries) — the left join's optionId comes back null
  // when the option doesn't exist or belongs to a different room.
  // `clear` requests don't send a real optionId (often NaN/0) — that's fine,
  // it just needs to be *a* valid integer parameter, since the join is only
  // consulted below when `!clear`. -1 never matches a real (serial) id.
  const joinOptionId = Number.isInteger(optionId) && optionId > 0 ? optionId : -1;
  const [check] = await db
    .select({ roomStatus: pollRooms.status, roomCode: pollRooms.code, optionId: pollOptions.id })
    .from(pollRooms)
    .leftJoin(
      pollOptions,
      and(eq(pollOptions.id, joinOptionId), eq(pollOptions.roomId, pollRooms.id)),
    )
    .where(eq(pollRooms.id, roomId))
    .limit(1);

  if (!check) return { error: "Plan not found." };
  if (check.roomStatus !== "open") return { error: "Voting is closed." };
  if (!clear && !check.optionId) return { error: "Option not found." };

  // Free of DB cost for guests (no session → no profile lookup); one cached
  // getProfile() round trip for signed-in voters.
  const voter = await resolveVoter();
  const displayName = voter.displayName;
  const voterId = voterAlias(voter.voterKey, roomId);

  // Clear any existing vote in this room, then insert unless clearing — as a
  // single writable-CTE statement (one round trip) instead of two sequential
  // DELETE/INSERT queries. Matters most on a high-latency DB connection,
  // where every extra round trip is pure added wait, not extra work.
  if (clear) {
    await db.execute(sql`
      DELETE FROM poll_votes AS pv
      USING poll_options AS po
      WHERE pv.option_id = po.id
        AND po.room_id = ${roomId}
        AND pv.voter_key = ${voter.voterKey}
    `);
  } else {
    await db.execute(sql`
      WITH cleared AS (
        DELETE FROM poll_votes AS pv
        USING poll_options AS po
        WHERE pv.option_id = po.id
          AND po.room_id = ${roomId}
          AND pv.voter_key = ${voter.voterKey}
      )
      INSERT INTO poll_votes (option_id, voter_key, display_name, value)
      VALUES (${optionId}, ${voter.voterKey}, ${displayName}, 1)
    `);
  }

  // Fire-and-forget — trackEvent already swallows its own errors, and the
  // voter doesn't need to wait on an analytics insert to get their response.
  void trackEvent("room_vote", {
    userId: voter.userId,
    guestKey: voter.userId ? null : voter.voterKey,
    properties: { roomId, optionId, clear },
  });

  // Server-authoritative broadcast: every vote source (web UI, API route,
  // future mobile) reliably notifies live viewers now, not just votes cast
  // through board.tsx's own client-side channel.send(). Also fire-and-forget.
  void sendVoteBroadcast(check.roomCode, {
    optionId: clear ? null : optionId,
    voterId,
    displayName,
    action: clear ? "clear" : "set",
  });

  return { ok: true, voterId };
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

/** One poll choice: a journal place, or free text typed straight into the form. */
export type RoomOptionInput = { placeId: number } | { label: string };

export const MAX_OPTION_LABEL = 60;
const MAX_OPTIONS = 12;

type NormalizedOptions = {
  placeIds: number[];
  labels: string[];
  /** Original order across both kinds, so sortOrder matches what the host typed. */
  ordered: RoomOptionInput[];
};

/**
 * Trim, cap and de-duplicate the submitted choices. Labels de-dupe
 * case-insensitively (the DB's unique index is exact-match, so "Pizza" and
 * "pizza" would both survive it and read as a bug to the host).
 */
function normalizeOptions(input: RoomOptionInput[]): NormalizedOptions | { error: string } {
  const placeIds: number[] = [];
  const labels: string[] = [];
  const ordered: RoomOptionInput[] = [];
  const seenPlaces = new Set<number>();
  const seenLabels = new Set<string>();

  for (const opt of input) {
    if ("placeId" in opt) {
      const id = Number(opt.placeId);
      if (!Number.isInteger(id) || id <= 0 || seenPlaces.has(id)) continue;
      seenPlaces.add(id);
      placeIds.push(id);
      ordered.push({ placeId: id });
    } else {
      const label = opt.label.trim().slice(0, MAX_OPTION_LABEL);
      const key = label.toLowerCase();
      if (!label || seenLabels.has(key)) continue;
      seenLabels.add(key);
      labels.push(label);
      ordered.push({ label });
    }
  }

  if (ordered.length < 2) return { error: "Add at least two choices." };
  if (ordered.length > MAX_OPTIONS) return { error: `Plans hold up to ${MAX_OPTIONS} choices.` };
  return { placeIds, labels, ordered };
}

export type CreateRoomInput = {
  host: RoomHost;
  /** The host's own username, so they aren't invited to their own room. Null for guests. */
  username: string | null;
  title: string;
  options: RoomOptionInput[];
  inviteUsernamesRaw: string;
  groupIds: number[];
  inviteCloseFriends: boolean;
  showVoters: boolean;
};

export async function createRoomCore(input: CreateRoomInput): Promise<RoomActionResult> {
  const { host, username, showVoters } = input;
  const title = input.title.trim();
  if (!title) return { error: "Give the plan a title." };

  const normalized = normalizeOptions(input.options);
  if ("error" in normalized) return normalized;
  const { placeIds, ordered } = normalized;

  if (placeIds.length > 0) {
    const found = await db.select({ id: places.id }).from(places).where(inArray(places.id, placeIds));
    if (found.length !== placeIds.length) {
      return { error: "One or more places were not found." };
    }
  }

  let code = roomCode();
  for (let i = 0; i < 5; i++) {
    const [clash] = await db.select({ id: pollRooms.id }).from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
    if (!clash) break;
    code = roomCode();
  }

  const [room] = await db
    .insert(pollRooms)
    .values({
      code,
      title,
      hostUserId: host.userId,
      hostGuestKey: host.guestKey,
      status: "open",
      showVoters,
    })
    .returning();

  await db.insert(pollOptions).values(
    ordered.map((opt, i) => ({
      roomId: room.id,
      placeId: "placeId" in opt ? opt.placeId : null,
      label: "label" in opt ? opt.label : null,
      sortOrder: i,
    })),
  );

  // Everything below is membership, which is keyed on a user id — a guest host
  // has none, so their room is share-link-only until they claim it by signing
  // in (see claimGuestRooms).
  const userId = host.userId;
  if (!userId) {
    await trackEvent("room_created", {
      guestKey: host.guestKey,
      properties: {
        roomId: room.id,
        code: room.code,
        placeCount: ordered.length,
        inviteCount: 0,
        fromSavedCount: 0,
        guestHosted: true,
      },
    });
    return { ok: true, code: room.code };
  }

  await db.insert(pollMembers).values({ roomId: room.id, userId, role: "host" });

  const inviteNames = input.inviteUsernamesRaw
    .split(/[\s,]+/)
    .map(normalizeUsername)
    .filter(Boolean);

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

  const savedPlaceCount =
    placeIds.length > 0 ? await countSavedPlacesFromList(userId, placeIds) : 0;

  await trackEvent("room_created", {
    userId,
    properties: {
      roomId: room.id,
      code: room.code,
      placeCount: ordered.length,
      inviteCount: inviteUserIds.size,
      fromSavedCount: savedPlaceCount,
    },
  });

  return { ok: true, code: room.code };
}

/**
 * Hand every room hosted by `guestKey` to `userId`. Called right after sign-in
 * so a guest who started a room and then made an account keeps it, along with
 * host controls (close/delete/invite) that are only reachable via a user id.
 */
export async function claimGuestRooms(userId: string, guestKey: string): Promise<number> {
  const claimed = await db
    .update(pollRooms)
    .set({ hostUserId: userId, hostGuestKey: null })
    .where(eq(pollRooms.hostGuestKey, guestKey))
    .returning({ id: pollRooms.id });

  if (claimed.length === 0) return 0;

  await db
    .insert(pollMembers)
    .values(claimed.map(({ id }) => ({ roomId: id, userId, role: "host" as const })))
    .onConflictDoNothing();

  return claimed.length;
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
  if (!room) return { error: "Plan not found." };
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
  if (!room) return { error: "Plan not found." };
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
  if (!room) return { error: "Plan not found." };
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

export async function closeRoomCore(host: RoomHost, code: string): Promise<RoomActionResult> {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || !ownsRoom(room, host)) {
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
    userId: host.userId,
    guestKey: host.guestKey,
    properties: { roomId: room.id, code, voterCount: Number(voteStats?.voterCount ?? 0) },
  });

  return { ok: true, code };
}

export async function deleteRoomCore(host: RoomHost, code: string): Promise<RoomActionResult> {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || !ownsRoom(room, host)) {
    return { error: "Only the host can delete this room." };
  }
  await db.delete(pollRooms).where(eq(pollRooms.id, room.id));
  return { ok: true };
}
