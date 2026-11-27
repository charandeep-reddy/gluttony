import { cache } from "react";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, pollMembers, pollOptions, pollRooms, pollVotes, profiles } from "@/db/schema";
import { getProfile } from "@/lib/auth";

/**
 * Raw room reads. Deliberately NOT in a "use server" file: these return whole
 * rows (`hostGuestKey`, every vote's `voterKey`) — credentials that must never
 * be reachable as client-callable endpoints. Callers are server components and
 * route handlers only; anything sent to a browser must go through
 * `getRoomBoardData`, which swaps keys for per-room aliases.
 */

/** Single room row — shared by metadata/header and getRoomBoard (React cache). */
export const getRoomRow = cache(async (code: string) => {
  const [room] = await db.select().from(pollRooms).where(eq(pollRooms.code, code)).limit(1);
  return room ?? null;
});

/** Lightweight room lookup for generateMetadata + streamed header. */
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
