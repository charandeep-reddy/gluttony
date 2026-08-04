"use server";

import { cache } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import { and, asc, desc, eq, ilike, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { getPlacesForPicker } from "@/db/queries";
import {
  cities,
  inviteGroupMembers,
  inviteGroups,
  places,
  pollMembers,
  pollOptions,
  pollRooms,
  pollVotes,
  profiles,
} from "@/db/schema";
import {
  getProfile,
  getUser,
  normalizeUsername,
  requireProfile,
  requireUser,
  resolveVoter,
} from "@/lib/auth";
import { createPlaceCore } from "@/lib/create-place";
import { trackEvent, type ProductEventName } from "@/lib/events";
import { listMyGroups } from "@/app/profile/actions";
import { getCloseFriendIds, listCloseFriends } from "@/db/social";
import { countSavedPlacesFromList } from "@/db/saved-places";

export type RoomActionState = {
  error?: string;
  ok?: boolean;
  voterKey?: string;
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
    .where(
      and(eq(inviteGroups.ownerUserId, ownerUserId), inArray(inviteGroups.id, uniqueIds)),
    );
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

export async function createRoom(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user, profile } = await requireProfile();
  const title = String(formData.get("title") ?? "").trim();
  const placeIds = formData
    .getAll("placeIds")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
  const inviteRaw = String(formData.get("invites") ?? "");
  const inviteNames = inviteRaw
    .split(/[\s,]+/)
    .map(normalizeUsername)
    .filter(Boolean);
  const groupIds = formData
    .getAll("groupIds")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0);
  const inviteCloseFriends = formData.get("inviteCloseFriends") === "1";
  const showVoters = formData.get("showVoters") === "1";

  if (!title) return { error: "Give the room a title." };

  const uniquePlaces = [...new Set(placeIds)];
  if (uniquePlaces.length < 2) return { error: "Pick at least two places." };

  const found = await db
    .select({ id: places.id })
    .from(places)
    .where(inArray(places.id, uniquePlaces));
  if (found.length !== uniquePlaces.length) {
    return { error: "One or more places were not found." };
  }

  try {
    let code = roomCode();
    for (let i = 0; i < 5; i++) {
      const [clash] = await db
        .select({ id: pollRooms.id })
        .from(pollRooms)
        .where(eq(pollRooms.code, code))
        .limit(1);
      if (!clash) break;
      code = roomCode();
    }

    const [room] = await db
      .insert(pollRooms)
      .values({
        code,
        title,
        hostUserId: user.id,
        status: "open",
        showVoters,
      })
      .returning();

    await db.insert(pollMembers).values({
      roomId: room.id,
      userId: user.id,
      role: "host",
    });

    await db.insert(pollOptions).values(
      uniquePlaces.map((placeId, i) => ({
        roomId: room.id,
        placeId,
        sortOrder: i,
      })),
    );

    const inviteUserIds = new Set<string>();

    const inviteUsernames = [...new Set(inviteNames)].filter(
      (username) => username !== profile.username,
    );
    if (inviteUsernames.length > 0) {
      const invitees = await db
        .select()
        .from(profiles)
        .where(inArray(profiles.username, inviteUsernames));
      for (const invitee of invitees) {
        if (invitee.userId !== user.id) inviteUserIds.add(invitee.userId);
      }
    }

    const fromGroups = await memberUserIdsFromOwnedGroups(user.id, groupIds);
    for (const id of fromGroups) {
      if (id !== user.id) inviteUserIds.add(id);
    }

    if (inviteCloseFriends) {
      const cfIds = await getCloseFriendIds(user.id);
      for (const id of cfIds) {
        if (id !== user.id) inviteUserIds.add(id);
      }
    }

    if (inviteUserIds.size > 0) {
      await db
        .insert(pollMembers)
        .values(
          [...inviteUserIds].map((userId) => ({
            roomId: room.id,
            userId,
            role: "member" as const,
          })),
        )
        .onConflictDoNothing();
    }

    const savedPlaceCount = await countSavedPlacesFromList(user.id, uniquePlaces);

    await trackEvent("room_created", {
      userId: user.id,
      properties: {
        roomId: room.id,
        code: room.code,
        placeCount: uniquePlaces.length,
        inviteCount: inviteUserIds.size,
        fromSavedCount: savedPlaceCount,
      },
    });

    redirect(`/rooms/${room.code}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Could not create room." };
  }
}

export async function inviteByUsername(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user, profile } = await requireProfile();
  const code = String(formData.get("code") ?? "").trim();
  const username = normalizeUsername(String(formData.get("username") ?? ""));

  if (!code || !username) return { error: "Username required." };
  if (username === profile.username) return { error: "You are already in this room." };

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== user.id) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const [invitee] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, username))
    .limit(1);
  if (!invitee) return { error: "No user with that username." };

  await db
    .insert(pollMembers)
    .values({
      roomId: room.id,
      userId: invitee.userId,
      role: "member",
    })
    .onConflictDoNothing();

  return {
    ok: true,
    member: {
      username: invitee.username,
      displayName: invitee.displayName,
      role: "member",
    },
  };
}

export async function inviteGroup(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user } = await requireProfile();
  const code = String(formData.get("code") ?? "").trim();
  const groupId = Number(formData.get("groupId"));

  if (!code || !Number.isInteger(groupId) || groupId <= 0) {
    return { error: "Pick a group." };
  }

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== user.id) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const memberIds = await memberUserIdsFromOwnedGroups(user.id, [groupId]);
  const inviteIds = memberIds.filter((id) => id !== user.id);
  if (inviteIds.length === 0) return { error: "That group has no members to invite." };

  await db
    .insert(pollMembers)
    .values(
      inviteIds.map((userId) => ({
        roomId: room.id,
        userId,
        role: "member" as const,
      })),
    )
    .onConflictDoNothing();

  const invited = await db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(inArray(profiles.userId, inviteIds))
    .orderBy(asc(profiles.username));

  return {
    ok: true,
    invitedCount: invited.length,
    members: invited.map((m) => ({
      username: m.username,
      displayName: m.displayName,
      role: "member",
    })),
  };
}

export async function inviteCloseFriends(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user } = await requireProfile();
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Missing room." };

  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room) return { error: "Room not found." };
  if (room.hostUserId !== user.id) return { error: "Only the host can invite." };
  if (room.status !== "open") return { error: "Room is closed." };

  const friendIds = (await getCloseFriendIds(user.id)).filter((id) => id !== user.id);
  if (friendIds.length === 0) {
    return { error: "No close friends to invite. Add some on your profile." };
  }

  await db
    .insert(pollMembers)
    .values(
      friendIds.map((userId) => ({
        roomId: room.id,
        userId,
        role: "member" as const,
      })),
    )
    .onConflictDoNothing();

  const invited = await db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(inArray(profiles.userId, friendIds))
    .orderBy(asc(profiles.username));

  return {
    ok: true,
    invitedCount: invited.length,
    members: invited.map((m) => ({
      username: m.username,
      displayName: m.displayName,
      role: "member",
    })),
  };
}

export { listMyGroups, listCloseFriends };

export async function castVote(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const roomId = Number(formData.get("roomId"));
  const optionId = Number(formData.get("optionId"));
  const clear = formData.get("clear") === "1";
  const guestName = String(formData.get("displayName") ?? "").trim();
  const preferredGuestKey = String(formData.get("voterKey") ?? "").trim();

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

  const voter = await resolveVoter(preferredGuestKey || null);
  const displayName =
    voter.userId != null ? voter.displayName : guestName || voter.displayName;

  if (!voter.userId && !guestName) {
    return { error: "Enter a display name to vote as a guest." };
  }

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

export async function closeRoom(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || room.hostUserId !== user.id) {
    throw new Error("Only the host can close this room.");
  }

  const roomOptionIds = db
    .select({ id: pollOptions.id })
    .from(pollOptions)
    .where(eq(pollOptions.roomId, room.id));
  const [voteStats] = await db
    .select({
      voterCount: sql<number>`count(distinct ${pollVotes.voterKey})`,
    })
    .from(pollVotes)
    .where(inArray(pollVotes.optionId, roomOptionIds));

  await db.update(pollRooms).set({ status: "closed" }).where(eq(pollRooms.id, room.id));
  await trackEvent("room_closed", {
    userId: user.id,
    properties: {
      roomId: room.id,
      code,
      voterCount: Number(voteStats?.voterCount ?? 0),
    },
  });
  redirect(`/rooms/${code}`);
}

export async function deleteRoom(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  if (!room || room.hostUserId !== user.id) {
    throw new Error("Only the host can delete this room.");
  }
  await db.delete(pollRooms).where(eq(pollRooms.id, room.id));
  redirect("/rooms");
}

export async function joinRoomAsMember(roomId: number, userId: string) {
  await db
    .insert(pollMembers)
    .values({ roomId, userId, role: "member" })
    .onConflictDoNothing();
}

/** Single room row — shared by metadata/header and getRoomBoard (React cache). */
export const getRoomRow = cache(async (code: string) => {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  return room ?? null;
});

/** Lightweight room lookup for generateMetadata + streamed header. */
export async function getRoomMeta(code: string) {
  return getRoomRow(code);
}

export const getRoomBoard = cache(async (code: string) => {
  const room = await getRoomRow(code);
  if (!room) return null;

  const roomOptionIds = db
    .select({ id: pollOptions.id })
    .from(pollOptions)
    .where(eq(pollOptions.roomId, room.id));

  const [options, votes, members, hostProfile] = await Promise.all([
    db
      .select({
        option: pollOptions,
        place: places,
        city: cities,
        votes: sql<number>`coalesce(count(${pollVotes.id}), 0)`,
      })
      .from(pollOptions)
      .innerJoin(places, eq(pollOptions.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(pollVotes, eq(pollVotes.optionId, pollOptions.id))
      .where(eq(pollOptions.roomId, room.id))
      .groupBy(pollOptions.id, places.id, cities.id)
      .orderBy(asc(pollOptions.sortOrder)),
    db.select().from(pollVotes).where(inArray(pollVotes.optionId, roomOptionIds)),
    db
      .select({
        member: pollMembers,
        profile: profiles,
      })
      .from(pollMembers)
      .leftJoin(profiles, eq(pollMembers.userId, profiles.userId))
      .where(eq(pollMembers.roomId, room.id)),
    getProfile(room.hostUserId),
  ]);

  return { room, options, votes, members, hostProfile };
});

export async function listMyRooms(userId: string) {
  return db
    .select({
      room: pollRooms,
      role: pollMembers.role,
    })
    .from(pollMembers)
    .innerJoin(pollRooms, eq(pollMembers.roomId, pollRooms.id))
    .where(eq(pollMembers.userId, userId))
    .orderBy(desc(pollRooms.createdAt));
}

export async function searchProfiles(query: string, exclude: string[] = []) {
  const q = normalizeUsername(query);
  if (q.length < 1) return [] as { username: string; displayName: string }[];

  const blocked = [...new Set(exclude.map(normalizeUsername).filter(Boolean))];

  return db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(
      blocked.length > 0
        ? and(ilike(profiles.username, `${q}%`), notInArray(profiles.username, blocked))
        : ilike(profiles.username, `${q}%`),
    )
    .orderBy(asc(profiles.username))
    .limit(8);
}

export async function placesForPicker() {
  return getPlacesForPicker();
}

export type CreatePlaceInlineState = {
  error?: string;
  place?: { id: number; name: string; cityId: number; cityName: string };
};

export async function createPlaceInline(
  _prev: CreatePlaceInlineState,
  formData: FormData,
): Promise<CreatePlaceInlineState> {
  await requireUser();

  const cityId = Number(formData.get("cityId"));
  if (!Number.isInteger(cityId) || cityId <= 0) {
    return { error: "Pick a city." };
  }

  const imageFile = formData.get("image");
  const image =
    imageFile instanceof File && imageFile.size > 0 ? imageFile : null;

  const result = await createPlaceCore({
    cityId,
    name: String(formData.get("name") ?? ""),
    address: String(formData.get("address") ?? ""),
    mapsUrlRaw: String(formData.get("mapsUrl") ?? ""),
    image,
  });

  if (!result.ok) return { error: result.error };

  return {
    place: {
      id: result.place.id,
      name: result.place.name,
      cityId: result.place.cityId,
      cityName: result.cityName,
    },
  };
}

const CLIENT_ROOM_EVENTS = new Set<ProductEventName>([
  "room_share",
  "winner_maps_open",
]);

export async function trackRoomClientEvent(
  name: ProductEventName,
  properties?: Record<string, unknown>,
) {
  if (!CLIENT_ROOM_EVENTS.has(name)) return;
  const user = await getUser();
  await trackEvent(name, {
    userId: user?.id ?? null,
    properties,
  });
}
