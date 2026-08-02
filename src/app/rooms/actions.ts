"use server";

import { cache } from "react";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { and, asc, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { getPlacesForPicker } from "@/db/queries";
import {
  cities,
  places,
  pollMembers,
  pollOptions,
  pollRooms,
  pollVotes,
  profiles,
} from "@/db/schema";
import {
  getProfile,
  normalizeUsername,
  requireProfile,
  requireUser,
  resolveVoter,
} from "@/lib/auth";

export type RoomActionState = {
  error?: string;
  ok?: boolean;
  voterKey?: string;
  member?: { username: string; displayName: string; role: string };
};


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
  const showVoters = formData.get("showVoters") === "1";

  if (!title) return { error: "Give the room a title." };
  if (placeIds.length === 0) return { error: "Pick at least one place." };

  const uniquePlaces = [...new Set(placeIds)];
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

    const inviteUsernames = [...new Set(inviteNames)].filter(
      (username) => username !== profile.username,
    );
    if (inviteUsernames.length > 0) {
      const invitees = await db
        .select()
        .from(profiles)
        .where(inArray(profiles.username, inviteUsernames));
      if (invitees.length > 0) {
        await db
          .insert(pollMembers)
          .values(
            invitees.map((invitee) => ({
              roomId: room.id,
              userId: invitee.userId,
              role: "member" as const,
            })),
          )
          .onConflictDoNothing();
      }
    }

    revalidatePath("/rooms");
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

export async function castVote(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const optionId = Number(formData.get("optionId"));
  const guestName = String(formData.get("displayName") ?? "").trim();
  const preferredGuestKey = String(formData.get("voterKey") ?? "").trim();

  if (!Number.isInteger(optionId)) return { error: "Invalid option." };

  const [option] = await db
    .select({
      option: pollOptions,
      room: pollRooms,
    })
    .from(pollOptions)
    .innerJoin(pollRooms, eq(pollOptions.roomId, pollRooms.id))
    .where(eq(pollOptions.id, optionId))
    .limit(1);

  if (!option) return { error: "Option not found." };
  if (option.room.status !== "open") return { error: "Voting is closed." };

  const voter = await resolveVoter(preferredGuestKey || null);
  const displayName =
    voter.userId != null
      ? voter.displayName
      : guestName || voter.displayName;

  if (!voter.userId && !guestName) {
    return { error: "Enter a display name to vote as a guest." };
  }

  // Toggle off if this option was already their pick.
  const removed = await db
    .delete(pollVotes)
    .where(and(eq(pollVotes.optionId, optionId), eq(pollVotes.voterKey, voter.voterKey)))
    .returning({ id: pollVotes.id });

  if (removed.length > 0) {
    return { ok: true, voterKey: voter.voterKey };
  }

  // Move: clear any other vote in this room, then cast.
  await db.execute(sql`
    DELETE FROM poll_votes AS pv
    USING poll_options AS po
    WHERE pv.option_id = po.id
      AND po.room_id = ${option.room.id}
      AND pv.voter_key = ${voter.voterKey}
  `);

  await db.insert(pollVotes).values({
    optionId,
    voterKey: voter.voterKey,
    displayName,
    value: 1,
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
  await db.update(pollRooms).set({ status: "closed" }).where(eq(pollRooms.id, room.id));
  revalidatePath(`/rooms/${code}`);
  revalidatePath("/rooms");
  redirect(`/rooms/${code}`);
}

export async function joinRoomAsMember(roomId: number, userId: string) {
  await db
    .insert(pollMembers)
    .values({ roomId, userId, role: "member" })
    .onConflictDoNothing();
}

export const getRoomBoard = cache(async (code: string) => {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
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

export async function searchProfiles(query: string) {
  const q = normalizeUsername(query);
  if (q.length < 2) return [];
  return db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(ilike(profiles.username, `${q}%`))
    .limit(8);
}

export async function placesForPicker() {
  return getPlacesForPicker();
}
