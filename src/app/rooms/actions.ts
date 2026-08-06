"use server";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, ilike, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { getPlacesForPicker } from "@/db/queries";
import { cities, places, pollMembers, pollOptions, pollRooms, pollVotes, profiles } from "@/db/schema";
import { getProfile, getUser, normalizeUsername, requireProfile, requireUser } from "@/lib/auth";
import { createPlaceCore } from "@/lib/create-place";
import { trackEvent, type ProductEventName } from "@/lib/events";
import { listMyGroups } from "@/app/profile/actions";
import { getClientIp } from "@/lib/rate-limit";
import {
  addPollMember,
  castVoteCore,
  closeRoomCore,
  createRoomCore,
  deleteRoomCore,
  inviteByUsernameCore,
  inviteCloseFriendsCore,
  inviteGroupCore,
  type RoomActionResult,
} from "@/db/rooms";

export type RoomActionState = RoomActionResult & { voterKey?: string };

export async function createRoom(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user, profile } = await requireProfile();
  const placeIds = formData.getAll("placeIds").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  const groupIds = formData.getAll("groupIds").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);

  const result = await createRoomCore({
    userId: user.id,
    username: profile.username,
    title: String(formData.get("title") ?? ""),
    placeIds,
    inviteUsernamesRaw: String(formData.get("invites") ?? ""),
    groupIds,
    inviteCloseFriends: formData.get("inviteCloseFriends") === "1",
    showVoters: formData.get("showVoters") === "1",
  });

  if (result.error) return result;
  redirect(`/rooms/${result.code}`);
}

export async function inviteByUsername(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user, profile } = await requireProfile();
  return inviteByUsernameCore(
    user.id,
    profile.username,
    String(formData.get("code") ?? "").trim(),
    String(formData.get("username") ?? ""),
  );
}

export async function inviteGroup(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user } = await requireProfile();
  return inviteGroupCore(
    user.id,
    String(formData.get("code") ?? "").trim(),
    Number(formData.get("groupId")),
  );
}

export async function inviteCloseFriends(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { user } = await requireProfile();
  return inviteCloseFriendsCore(user.id, String(formData.get("code") ?? "").trim());
}

export { listMyGroups };

export async function castVote(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const roomId = Number(formData.get("roomId"));
  const optionId = Number(formData.get("optionId"));
  const clear = formData.get("clear") === "1";
  const preferredGuestKey = String(formData.get("voterKey") ?? "").trim();
  const ip = getClientIp(await headers());

  return castVoteCore({
    roomId,
    optionId,
    clear,
    preferredGuestKey: preferredGuestKey || null,
    ip,
  });
}

export async function closeRoom(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  const result = await closeRoomCore(user.id, code);
  if (result.error) throw new Error(result.error);
  redirect(`/rooms/${code}`);
}

export async function deleteRoom(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim();
  const result = await deleteRoomCore(user.id, code);
  if (result.error) throw new Error(result.error);
  redirect("/rooms");
}

export async function joinRoomAsMember(roomId: number) {
  const user = await requireUser();
  await addPollMember(roomId, user.id);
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

export async function listMyRooms() {
  const user = await requireUser();
  return db
    .select({
      room: pollRooms,
      role: pollMembers.role,
    })
    .from(pollMembers)
    .innerJoin(pollRooms, eq(pollMembers.roomId, pollRooms.id))
    .where(eq(pollMembers.userId, user.id))
    .orderBy(desc(pollRooms.createdAt));
}

export async function searchProfiles(query: string, exclude: string[] = []) {
  await requireUser();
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
