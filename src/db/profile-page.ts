import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, closeFriends, follows, homeMeals, items, places, profiles, savedItems, savedPlaces, visits } from "@/db/schema";
import { getProfileByUsername } from "@/db/social";
import type { SavedItemRow } from "@/db/saved-items";
import type { SavedPlaceRow } from "@/db/saved-places";
import { getUser, getProfile } from "@/lib/auth";
import { profileAuthorSavedFilterForViewer, profileAuthorSavedItemsFilterForViewer } from "@/lib/saved-visibility";
import { profileAuthorMealsFilterForViewer, profileAuthorVisitsFilterForViewer } from "@/lib/visibility";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

const PROFILE_LIST_LIMIT = 40;

async function getViewerRelationship(ownerUserId: string, viewerUserId: string) {
  const [row] = await db
    .select({
      following: sql<boolean>`exists (
        select 1 from ${follows}
        where ${follows.followerUserId} = ${viewerUserId}
          and ${follows.followingUserId} = ${ownerUserId}
      )`,
      closeFriend: sql<boolean>`exists (
        select 1 from ${closeFriends}
        where ${closeFriends.ownerUserId} = ${ownerUserId}
          and ${closeFriends.friendUserId} = ${viewerUserId}
      )`,
    })
    .from(profiles)
    .where(eq(profiles.userId, ownerUserId))
    .limit(1);

  return {
    following: row?.following ?? false,
    closeFriend: row?.closeFriend ?? false,
  };
}

async function getProfileSocialCounts(userId: string) {
  const [row] = await db
    .select({
      followers: sql<number>`(
        select count(*)::int from ${follows} where ${follows.followingUserId} = ${profiles.userId}
      )`,
      following: sql<number>`(
        select count(*)::int from ${follows} where ${follows.followerUserId} = ${profiles.userId}
      )`,
      publicVisits: sql<number>`(
        select count(*)::int from ${visits}
        where ${visits.userId} = ${profiles.userId} and ${visits.visibility} = 'public'
      )`,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  return {
    followers: Number(row?.followers ?? 0),
    following: Number(row?.following ?? 0),
    publicVisits: Number(row?.publicVisits ?? 0),
  };
}

async function fetchProfileVisits(args: {
  profileUserId: string;
  viewerUserId: string | null;
  limit?: number;
}) {
  const { profileUserId, viewerUserId, limit = PROFILE_LIST_LIMIT } = args;

  const rows = await db
    .select({
      visit: visits,
      place: places,
      city: cities,
      total: sql<number>`count(*) over()::int`,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorVisitsFilterForViewer({
        authorUserId: profileUserId,
        viewerUserId,
      }),
    )
    .orderBy(desc(visits.date))
    .limit(limit);

  return {
    rows: rows.map(({ visit, place, city }) => ({
      visit: reviveDates(visit, ["date", "createdAt"]),
      place,
      city,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

async function fetchProfileSavedPlaces(args: {
  profileUserId: string;
  viewerUserId: string | null;
  limit?: number;
}): Promise<{ rows: SavedPlaceRow[]; total: number }> {
  const { profileUserId, viewerUserId, limit = PROFILE_LIST_LIMIT } = args;

  const rows = await db
    .select({
      saved: savedPlaces,
      place: places,
      city: cities,
      total: sql<number>`count(*) over()::int`,
    })
    .from(savedPlaces)
    .innerJoin(places, eq(savedPlaces.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorSavedFilterForViewer({
        authorUserId: profileUserId,
        viewerUserId,
      }),
    )
    .orderBy(desc(savedPlaces.createdAt))
    .limit(limit);

  return {
    rows: rows.map(({ saved, place, city }) => ({
      saved: reviveDates(saved, ["createdAt"]),
      place,
      city,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

async function fetchProfileSavedItems(args: {
  profileUserId: string;
  viewerUserId: string | null;
  limit?: number;
}): Promise<{ rows: SavedItemRow[]; total: number }> {
  const { profileUserId, viewerUserId, limit = PROFILE_LIST_LIMIT } = args;

  const rows = await db
    .select({
      saved: savedItems,
      item: items,
      visit: visits,
      place: places,
      city: cities,
      total: sql<number>`count(*) over()::int`,
    })
    .from(savedItems)
    .innerJoin(items, eq(savedItems.itemId, items.id))
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorSavedItemsFilterForViewer({
        authorUserId: profileUserId,
        viewerUserId,
      }),
    )
    .orderBy(desc(savedItems.createdAt))
    .limit(limit);

  return {
    rows: rows.map(({ saved, item, visit, place, city }) => ({
      saved: reviveDates(saved, ["createdAt"]),
      item,
      visit: reviveDates(visit, ["date", "createdAt"]),
      place,
      city,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

async function fetchProfileMeals(args: {
  profileUserId: string;
  viewerUserId: string | null;
  limit?: number;
}) {
  const { profileUserId, viewerUserId, limit = PROFILE_LIST_LIMIT } = args;

  const rows = await db
    .select({
      meal: homeMeals,
      total: sql<number>`count(*) over()::int`,
    })
    .from(homeMeals)
    .where(
      profileAuthorMealsFilterForViewer({
        authorUserId: profileUserId,
        viewerUserId,
      }),
    )
    .orderBy(desc(homeMeals.date))
    .limit(limit);

  return {
    rows: rows.map(({ meal }) => reviveDates(meal, ["date", "createdAt"])),
    total: Number(rows[0]?.total ?? 0),
  };
}

/** Profile page loader — 2 DB round-trips instead of ~13. */
export async function loadProfilePage(username: string) {
  const [profile, viewer] = await Promise.all([getProfileByUsername(username), getUser()]);
  if (!profile) return null;

  const viewerUserId = viewer?.id ?? null;
  const isOwner = viewerUserId === profile.userId;

  const [
    viewerProfile,
    relationship,
    visitsBundle,
    mealsBundle,
    savedPlacesBundle,
    savedItemsBundle,
    socialCounts,
  ] = await Promise.all([
    viewerUserId ? getProfile(viewerUserId) : Promise.resolve(null),
    viewerUserId && !isOwner
      ? getViewerRelationship(profile.userId, viewerUserId)
      : Promise.resolve({ following: false, closeFriend: isOwner }),
    fetchProfileVisits({ profileUserId: profile.userId, viewerUserId }),
    fetchProfileMeals({ profileUserId: profile.userId, viewerUserId }),
    fetchProfileSavedPlaces({ profileUserId: profile.userId, viewerUserId }),
    fetchProfileSavedItems({ profileUserId: profile.userId, viewerUserId }),
    getProfileSocialCounts(profile.userId),
  ]);

  return {
    profile,
    viewer,
    viewerProfile,
    isOwner,
    viewerFollows: relationship.following,
    viewerIsCloseFriend: isOwner || relationship.closeFriend,
    visits: visitsBundle.rows,
    visibleCount: visitsBundle.total,
    meals: mealsBundle.rows,
    mealsCount: mealsBundle.total,
    savedList: savedPlacesBundle.rows,
    savedCount: savedPlacesBundle.total,
    savedItemsList: savedItemsBundle.rows,
    savedItemsCount: savedItemsBundle.total,
    followers: socialCounts.followers,
    following: socialCounts.following,
    publicCount: socialCounts.publicVisits,
  };
}
