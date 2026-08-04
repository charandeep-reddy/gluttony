import { cache } from "react";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, follows, places, profiles, visits } from "@/db/schema";
import { profileAuthorVisitsFilter, publicVisitsFilter } from "@/lib/visibility";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

export const getFollowingIds = cache(async (userId: string): Promise<string[]> => {
  const rows = await db
    .select({ id: follows.followingUserId })
    .from(follows)
    .where(eq(follows.followerUserId, userId));
  return rows.map((r) => r.id);
});

export const getFollowerCount = cache(async (userId: string) => {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followingUserId, userId));
  return Number(row?.n ?? 0);
});

export const getFollowingCount = cache(async (userId: string) => {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followerUserId, userId));
  return Number(row?.n ?? 0);
});

export const getFollowers = cache(async (userId: string, limit = 100) => {
  return db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
      isPro: profiles.isPro,
      followedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(profiles, eq(follows.followerUserId, profiles.userId))
    .where(eq(follows.followingUserId, userId))
    .orderBy(desc(follows.createdAt))
    .limit(limit);
});

export const getFollowing = cache(async (userId: string, limit = 100) => {
  return db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
      isPro: profiles.isPro,
      followedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(profiles, eq(follows.followingUserId, profiles.userId))
    .where(eq(follows.followerUserId, userId))
    .orderBy(desc(follows.createdAt))
    .limit(limit);
});

export const isFollowing = cache(async (followerUserId: string, followingUserId: string) => {
  const [row] = await db
    .select({ id: follows.id })
    .from(follows)
    .where(
      and(
        eq(follows.followerUserId, followerUserId),
        eq(follows.followingUserId, followingUserId),
      ),
    )
    .limit(1);
  return !!row;
});

export const getProfileByUsername = cache(async (username: string) => {
  const key = username.toLowerCase();
  const [row] = await db.select().from(profiles).where(eq(profiles.username, key)).limit(1);
  return row ?? null;
});

export async function getProfileVisits(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerFollows: boolean;
  limit?: number;
}) {
  const { profileUserId, viewerUserId, viewerFollows, limit = 40 } = args;

  const rows = await db
    .select({
      visit: visits,
      place: places,
      city: cities,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorVisitsFilter({
        authorUserId: profileUserId,
        viewerUserId,
        viewerFollowsAuthor: viewerFollows,
      }),
    )
    .orderBy(desc(visits.date))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    visit: reviveDates(r.visit, ["date", "createdAt"]),
  }));
}

export async function countVisibleProfileVisits(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerFollows: boolean;
}) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(
      profileAuthorVisitsFilter({
        authorUserId: args.profileUserId,
        viewerUserId: args.viewerUserId,
        viewerFollowsAuthor: args.viewerFollows,
      }),
    );
  return Number(row?.n ?? 0);
}

export async function getVisitAuthor(userId: string | null) {
  if (!userId) return null;
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row ?? null;
}

export async function getProfilesByUserIds(userIds: string[]) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) {
    return new Map<string, (typeof profiles)["$inferSelect"]>();
  }

  const rows = await db.select().from(profiles).where(inArray(profiles.userId, ids));
  return new Map(rows.map((r) => [r.userId, r]));
}

const RATED_PLACE_LIMIT = 200;

/** Places the user rated highly — for Pro Pick bias. */
export async function getUserRatedPlaces(userId: string, minRating = 4) {
  return db
    .selectDistinctOn([places.id], {
      place: places,
      city: cities,
      rating: visits.rating,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(and(eq(visits.userId, userId), sql`${visits.rating} >= ${minRating}`))
    .orderBy(places.id, desc(visits.rating))
    .limit(RATED_PLACE_LIMIT);
}

/** Circle members' highly-rated places (for smarter pick pools). */
export async function getCircleRatedPlaces(userId: string, minRating = 4) {
  const followingIds = await getFollowingIds(userId);
  if (followingIds.length === 0) return [];

  return db
    .selectDistinctOn([places.id], {
      place: places,
      city: cities,
      rating: visits.rating,
      authorId: visits.userId,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      and(
        inArray(visits.userId, followingIds),
        sql`${visits.rating} >= ${minRating}`,
        inArray(visits.visibility, ["public", "circle"]),
      ),
    )
    .orderBy(places.id, desc(visits.rating))
    .limit(RATED_PLACE_LIMIT);
}

export async function countPublicVisitsByUser(userId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(and(eq(visits.userId, userId), publicVisitsFilter()));
  return Number(row?.n ?? 0);
}
