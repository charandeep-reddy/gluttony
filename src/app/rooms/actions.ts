"use server";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq, ilike, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { getPlacesForPicker } from "@/db/queries";
import { cities, places, pollMembers, pollOptions, pollRooms, pollVotes, profiles } from "@/db/schema";
import {
  getProfile,
  getRoomHost,
  getUser,
  normalizeUsername,
  requireProfile,
  requireRoomHost,
  requireUser,
} from "@/lib/auth";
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
  type RoomOptionInput,
} from "@/db/rooms";

export type RoomActionState = RoomActionResult & { voterKey?: string };

export async function createRoom(
  _prev: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  // Guest-open by design: a stranger who lands on a shared room link can start
  // their own without an account. Signed-in extras (invites, journal places)
  // are simply absent from the payload when there's no profile.
  const host = await requireRoomHost();
  const profile = host.userId ? await getProfile(host.userId) : null;

  // Choices arrive under two field names; journal places sort ahead of
  // free-text ones, and each group keeps the order it was added in.
  const placeIds = formData.getAll("placeIds").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  const labels = formData.getAll("labels").map((v) => String(v));
  const groupIds = formData.getAll("groupIds").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);

  const options: RoomOptionInput[] = [
    ...placeIds.map((placeId) => ({ placeId })),
    ...labels.map((label) => ({ label })),
  ];

  const result = await createRoomCore({
    host,
    username: profile?.username ?? null,
    title: String(formData.get("title") ?? ""),
    options,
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
  const host = await requireRoomHost();
  const code = String(formData.get("code") ?? "").trim();
  const result = await closeRoomCore(host, code);
  if (result.error) throw new Error(result.error);
  redirect(`/rooms/${code}`);
}

export async function deleteRoom(formData: FormData) {
  const host = await requireRoomHost();
  const code = String(formData.get("code") ?? "").trim();
  const result = await deleteRoomCore(host, code);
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
      // Left joins, not inner: a free-text option has no place, and an inner
      // join would silently drop it from the board.
      .leftJoin(places, eq(pollOptions.placeId, places.id))
      .leftJoin(cities, eq(places.cityId, cities.id))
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
    room.hostUserId ? getProfile(room.hostUserId) : Promise.resolve(null),
  ]);

  return { room, options, votes, members, hostProfile };
});

export type MyRoom = {
  room: typeof pollRooms.$inferSelect;
  role: "host" | "member" | "voter";
};

/**
 * Rooms worth showing this visitor, whoever they are. Derives identity itself
 * rather than taking a userId — every export of this "use server" module is a
 * client-callable endpoint (see CLAUDE.md).
 *
 * Guests get a real list too: the room they hosted off a shared link, and any
 * room they voted in. Without that, `/rooms` is an empty page for exactly the
 * people the share link just brought in.
 */
export async function listMyRooms(): Promise<MyRoom[]> {
  const host = await getRoomHost();
  if (!host) return [];

  const voterKey = host.userId ?? host.guestKey;

  const [memberRows, guestHosted, votedRows] = await Promise.all([
    host.userId
      ? db
          .select({ room: pollRooms, role: pollMembers.role })
          .from(pollMembers)
          .innerJoin(pollRooms, eq(pollMembers.roomId, pollRooms.id))
          .where(eq(pollMembers.userId, host.userId))
      : Promise.resolve([]),
    host.guestKey
      ? db.select().from(pollRooms).where(eq(pollRooms.hostGuestKey, host.guestKey))
      : Promise.resolve([]),
    db
      .selectDistinct({ room: pollRooms })
      .from(pollVotes)
      .innerJoin(pollOptions, eq(pollVotes.optionId, pollOptions.id))
      .innerJoin(pollRooms, eq(pollOptions.roomId, pollRooms.id))
      .where(eq(pollVotes.voterKey, voterKey)),
  ]);

  // Strongest role wins when a room shows up from more than one source — you
  // host and voted in your own room, and "voter" would be the misleading label.
  const byId = new Map<number, MyRoom>();
  const rank = { host: 3, member: 2, voter: 1 } as const;
  const add = (room: typeof pollRooms.$inferSelect, role: MyRoom["role"]) => {
    const existing = byId.get(room.id);
    if (existing && rank[existing.role] >= rank[role]) return;
    byId.set(room.id, { room, role });
  };

  for (const { room, role } of memberRows) {
    add(room, role === "host" ? "host" : "member");
  }
  for (const room of guestHosted) add(room, "host");
  for (const { room } of votedRows) add(room, "voter");

  return [...byId.values()].sort(
    (a, b) => b.room.createdAt.getTime() - a.room.createdAt.getTime(),
  );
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
