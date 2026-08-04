import { cache } from "react";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, savedPlaces } from "@/db/schema";
import { profileAuthorSavedFilter } from "@/lib/saved-visibility";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

export type SavedPlaceRow = {
  saved: typeof savedPlaces.$inferSelect;
  place: typeof places.$inferSelect;
  city: typeof cities.$inferSelect;
};

export const getSavedPlaceForUser = cache(
  async (userId: string, placeId: number) => {
    const [row] = await db
      .select()
      .from(savedPlaces)
      .where(and(eq(savedPlaces.userId, userId), eq(savedPlaces.placeId, placeId)))
      .limit(1);
    return row ?? null;
  },
);

export async function listUserSavedPlaces(
  userId: string,
  limit = 50,
): Promise<SavedPlaceRow[]> {
  const rows = await db
    .select({
      saved: savedPlaces,
      place: places,
      city: cities,
    })
    .from(savedPlaces)
    .innerJoin(places, eq(savedPlaces.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(savedPlaces.userId, userId))
    .orderBy(desc(savedPlaces.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    saved: reviveDates(r.saved, ["createdAt"]),
  }));
}

export async function listProfileSavedPlaces(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
  limit?: number;
}): Promise<SavedPlaceRow[]> {
  const { profileUserId, viewerUserId, viewerIsCloseFriend, limit = 40 } = args;

  const rows = await db
    .select({
      saved: savedPlaces,
      place: places,
      city: cities,
    })
    .from(savedPlaces)
    .innerJoin(places, eq(savedPlaces.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorSavedFilter({
        authorUserId: profileUserId,
        viewerUserId,
        viewerIsCloseFriend,
      }),
    )
    .orderBy(desc(savedPlaces.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    saved: reviveDates(r.saved, ["createdAt"]),
  }));
}

export async function countVisibleProfileSavedPlaces(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(savedPlaces)
    .where(
      profileAuthorSavedFilter({
        authorUserId: args.profileUserId,
        viewerUserId: args.viewerUserId,
        viewerIsCloseFriend: args.viewerIsCloseFriend,
      }),
    );
  return Number(row?.n ?? 0);
}

export async function countSavedPlacesFromList(
  userId: string,
  placeIds: number[],
): Promise<number> {
  if (placeIds.length === 0) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(savedPlaces)
    .where(
      and(eq(savedPlaces.userId, userId), inArray(savedPlaces.placeId, placeIds)),
    );
  return Number(row?.n ?? 0);
}
