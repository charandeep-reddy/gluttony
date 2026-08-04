import { cache } from "react";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, closeFriends, follows, places, profiles, visits } from "@/db/schema";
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

/** Friend user ids on the owner's Close Friends list. */
export const getCloseFriendIds = cache(async (ownerUserId: string): Promise<string[]> => {
  const rows = await db
    .select({ id: closeFriends.friendUserId })
    .from(closeFriends)
    .where(eq(closeFriends.ownerUserId, ownerUserId));
  return rows.map((r) => r.id);
});

/** Owners who listed this viewer as a close friend (reverse lookup for feeds). */
export const getOwnerIdsWhoListedViewer = cache(
  async (viewerUserId: string): Promise<string[]> => {
    const rows = await db
      .select({ id: closeFriends.ownerUserId })
      .from(closeFriends)
      .where(eq(closeFriends.friendUserId, viewerUserId));
    return rows.map((r) => r.id);
  },
);

export const isCloseFriend = cache(
  async (ownerUserId: string, friendUserId: string): Promise<boolean> => {
    if (ownerUserId === friendUserId) return true;
    const [row] = await db
      .select({ id: closeFriends.id })
      .from(closeFriends)
      .where(
        and(
          eq(closeFriends.ownerUserId, ownerUserId),
          eq(closeFriends.friendUserId, friendUserId),
        ),
      )
      .limit(1);
    return !!row;
  },
);

export const listCloseFriends = cache(async (ownerUserId: string) => {
  return db
    .select({
      userId: profiles.userId,
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(closeFriends)
    .innerJoin(profiles, eq(closeFriends.friendUserId, profiles.userId))
    .where(eq(closeFriends.ownerUserId, ownerUserId))
    .orderBy(asc(profiles.username));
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
  viewerIsCloseFriend: boolean;
  limit?: number;
}) {
  const { profileUserId, viewerUserId, viewerIsCloseFriend, limit = 40 } = args;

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
        viewerIsCloseFriend,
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
  viewerIsCloseFriend: boolean;
}) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(
      profileAuthorVisitsFilter({
        authorUserId: args.profileUserId,
        viewerUserId: args.viewerUserId,
        viewerIsCloseFriend: args.viewerIsCloseFriend,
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

export async function countPublicVisitsByUser(userId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(and(eq(visits.userId, userId), publicVisitsFilter()));
  return Number(row?.n ?? 0);
}
