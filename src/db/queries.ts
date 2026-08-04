import { cache } from "react";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { computePlaceRating, type PlaceRating } from "@/lib/rating";
import { publicVisitsFilter, visibleVisitsFilter } from "@/lib/visibility";
import { getFollowingIds, getOwnerIdsWhoListedViewer } from "@/db/social";
import { listUserSavedItems } from "@/db/saved-items";
import { listUserSavedPlaces } from "@/db/saved-places";
import { getMealFeedForUser, getRecentMealsForUser } from "@/db/meals";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

const foodAvgSubquery = sql<number | null>`(
  select avg(case when items.rating > 0 then items.rating end)
  from items
  inner join visits as v2 on items.visit_id = v2.id
  where v2.place_id = ${places.id}
    and v2.visibility = 'public'
)`;

const visitAvgExpr = sql<number | null>`avg(case when ${visits.rating} > 0 and ${visits.visibility} = 'public' then ${visits.rating} end)`;

function ratingFromAvgs(
  visitAvg: number | null | undefined,
  foodAvg: number | null | undefined,
): PlaceRating {
  const v = visitAvg != null && Number.isFinite(Number(visitAvg)) ? Number(visitAvg) : null;
  const f = foodAvg != null && Number.isFinite(Number(foodAvg)) ? Number(foodAvg) : null;
  return computePlaceRating(v != null ? [v] : [], f != null ? [f] : []);
}

async function fetchPlaceRatingAvgs(placeIds: number[]) {
  if (placeIds.length === 0) return new Map<number, PlaceRating>();

  const [visitRows, foodRows] = await Promise.all([
    db
      .select({
        placeId: visits.placeId,
        avg: sql<number | null>`avg(case when ${visits.rating} > 0 then ${visits.rating} end)`,
      })
      .from(visits)
      .where(and(inArray(visits.placeId, placeIds), eq(visits.visibility, "public")))
      .groupBy(visits.placeId),
    db
      .select({
        placeId: visits.placeId,
        avg: sql<number | null>`avg(case when ${items.rating} > 0 then ${items.rating} end)`,
      })
      .from(items)
      .innerJoin(visits, eq(items.visitId, visits.id))
      .where(and(inArray(visits.placeId, placeIds), eq(visits.visibility, "public")))
      .groupBy(visits.placeId),
  ]);

  const visitMap = new Map(visitRows.map((r) => [r.placeId, r.avg != null ? Number(r.avg) : null]));
  const foodMap = new Map(foodRows.map((r) => [r.placeId, r.avg != null ? Number(r.avg) : null]));

  const out = new Map<number, PlaceRating>();
  for (const id of placeIds) {
    const v = visitMap.get(id);
    const f = foodMap.get(id);
    out.set(
      id,
      computePlaceRating(
        v != null && Number.isFinite(v) ? [v] : [],
        f != null && Number.isFinite(f) ? [f] : [],
      ),
    );
  }
  return out;
}

export const getCityBySlug = cache(async (slug: string) => {
  const key = slug.toLowerCase();
  return unstable_cache(
    async () => {
      const [city] = await db.select().from(cities).where(eq(cities.slug, key)).limit(1);
      return city ?? null;
    },
    ["city-by-slug", key],
    { revalidate: 600, tags: ["cities"] },
  )();
});

export const getPlaceByCityIdSlug = cache(async (cityId: number, slug: string) => {
  const key = slug.toLowerCase();
  return unstable_cache(
    async () => {
      const [place] = await db
        .select()
        .from(places)
        .where(and(eq(places.cityId, cityId), eq(places.slug, key)))
        .limit(1);
      return place ?? null;
    },
    ["place-by-city-slug", String(cityId), key],
    { revalidate: 600, tags: ["places", `city:${cityId}`] },
  )();
});

/** City + place in one round-trip (by slugs). */
export const getPlaceContextBySlugs = cache(async (citySlug: string, placeSlug: string) => {
  const cityKey = citySlug.toLowerCase();
  const placeKey = placeSlug.toLowerCase();
  return unstable_cache(
    async () => {
      const [row] = await db
        .select({ city: cities, place: places })
        .from(places)
        .innerJoin(cities, eq(places.cityId, cities.id))
        .where(and(eq(cities.slug, cityKey), eq(places.slug, placeKey)))
        .limit(1);
      return row ?? null;
    },
    ["place-context-by-slugs", cityKey, placeKey],
    { revalidate: 600, tags: ["places", "cities"] },
  )();
});

export const getVisitsByPlace = cache(async (placeId: number, viewerUserId?: string | null) => {
  const closeFriendOwnerIds = viewerUserId
    ? await getOwnerIdsWhoListedViewer(viewerUserId)
    : [];
  const filter = and(
    eq(visits.placeId, placeId),
    visibleVisitsFilter(viewerUserId ?? null, closeFriendOwnerIds),
  );

  const rows = await db
    .select()
    .from(visits)
    .where(filter)
    .orderBy(desc(visits.date));

  return rows.map((r) => reviveDates(r, ["date", "createdAt"]));
});

export async function getItemsByVisit(visitId: number) {
  const rows = await db
    .select()
    .from(items)
    .where(eq(items.visitId, visitId))
    .orderBy(desc(items.createdAt));
  return rows.map((r) => reviveDates(r, ["createdAt"]));
}

export const getItemsByPlace = cache(async (cityId: number, slug: string) => {
  const key = slug.toLowerCase();
  const rows = await unstable_cache(
    async () => {
      return db
        .select({ item: items, visitId: visits.id, visitDate: visits.date })
        .from(items)
        .innerJoin(visits, eq(items.visitId, visits.id))
        .innerJoin(places, eq(visits.placeId, places.id))
        .where(
          and(eq(places.cityId, cityId), eq(places.slug, key), publicVisitsFilter()),
        )
        .orderBy(desc(visits.date), desc(items.createdAt));
    },
    ["items-by-place", String(cityId), key],
    { revalidate: 120, tags: ["items", "visits", `city:${cityId}`] },
  )();
  return rows.map((r) => reviveDates(r, ["visitDate"]));
});

export const getPlacesByCity = cache(async (cityId: number) => {
  return unstable_cache(
    async () => {
      const rows = await db
        .select({
          place: places,
          visitCount: sql<number>`count(${visits.id}) filter (where ${visits.visibility} = 'public')`,
          visitAvg: visitAvgExpr,
          foodAvg: foodAvgSubquery,
        })
        .from(places)
        .leftJoin(visits, eq(visits.placeId, places.id))
        .where(eq(places.cityId, cityId))
        .groupBy(places.id)
        .orderBy(asc(places.name));

      return rows.map((r) => ({
        place: r.place,
        visitCount: r.visitCount,
        rating: ratingFromAvgs(r.visitAvg, r.foodAvg),
      }));
    },
    ["places-by-city", String(cityId)],
    { revalidate: 300, tags: ["places", `city:${cityId}`] },
  )();
});

export const getPlacesDirectory = unstable_cache(
  async () => {
    const rows = await db
      .select({
        place: places,
        visitCount: sql<number>`count(${visits.id}) filter (where ${visits.visibility} = 'public')`,
        visitAvg: visitAvgExpr,
        foodAvg: foodAvgSubquery,
        cityName: cities.name,
        citySlug: cities.slug,
        cityState: cities.state,
      })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(visits, eq(visits.placeId, places.id))
      .groupBy(places.id, cities.id)
      .orderBy(asc(cities.name), asc(places.name));

    return rows.map((r) => ({
      place: r.place,
      visitCount: r.visitCount,
      cityName: r.cityName,
      citySlug: r.citySlug,
      cityState: r.cityState,
      rating: ratingFromAvgs(r.visitAvg, r.foodAvg),
    }));
  },
  ["places-directory"],
  { revalidate: 300, tags: ["places", "cities"] },
);

export const getPlacesForPicker = unstable_cache(
  async () => {
    return db
      .select({
        place: places,
        cityName: cities.name,
        citySlug: cities.slug,
      })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(asc(cities.name), asc(places.name));
  },
  ["places-for-picker"],
  { revalidate: 300, tags: ["places", "cities"] },
);

export async function getHomeData() {
  const data = await unstable_cache(
    async () => {
      const [cityRows, recentVisits, [placeCount], [visitCount], [itemCount]] = await Promise.all([
        db.select().from(cities).orderBy(asc(cities.name)),
        db
          .select({
            visit: visits,
            place: places,
            city: cities,
          })
          .from(visits)
          .innerJoin(places, eq(visits.placeId, places.id))
          .innerJoin(cities, eq(places.cityId, cities.id))
          .where(publicVisitsFilter())
          .orderBy(desc(visits.date))
          .limit(5),
        db.select({ n: sql<number>`count(*)::int` }).from(places),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(visits)
          .where(publicVisitsFilter()),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(items)
          .innerJoin(visits, eq(items.visitId, visits.id))
          .where(publicVisitsFilter()),
      ]);

      return {
        cities: cityRows,
        recentVisits,
        stats: {
          places: Number(placeCount?.n ?? 0),
          visits: Number(visitCount?.n ?? 0),
          items: Number(itemCount?.n ?? 0),
        },
      };
    },
    ["home-data"],
    { revalidate: 60, tags: ["home", "cities", "places", "visits"] },
  )();

  return {
    ...data,
    recentVisits: data.recentVisits.map((r) => ({
      ...r,
      visit: reviveDates(r.visit, ["date", "createdAt"]),
    })),
  };
}

/** Signed-in home: your recent visits + feed (public from following + CF notes). */
export async function getPersonalizedHome(userId: string) {
  const [followingIds, closeFriendOwnerIds] = await Promise.all([
    getFollowingIds(userId),
    getOwnerIdsWhoListedViewer(userId),
  ]);

  const feedParts = [];
  if (followingIds.length > 0) {
    feedParts.push(
      and(inArray(visits.userId, followingIds), eq(visits.visibility, "public")),
    );
  }
  if (closeFriendOwnerIds.length > 0) {
    feedParts.push(
      and(
        inArray(visits.userId, closeFriendOwnerIds),
        eq(visits.visibility, "close_friends"),
      ),
    );
  }
  const feedFilter =
    feedParts.length === 0
      ? null
      : feedParts.length === 1
        ? feedParts[0]!
        : or(...feedParts);

  const [myVisits, feed, feedMeals, myMeals, savedPlaces, savedItems, cityRows, [placeCount], [myVisitCount]] =
    await Promise.all([
    db
      .select({
        visit: visits,
        place: places,
        city: cities,
      })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(visits.userId, userId))
      .orderBy(desc(visits.date))
      .limit(8),
    feedFilter
      ? db
          .select({
            visit: visits,
            place: places,
            city: cities,
          })
          .from(visits)
          .innerJoin(places, eq(visits.placeId, places.id))
          .innerJoin(cities, eq(places.cityId, cities.id))
          .where(feedFilter)
          .orderBy(desc(visits.date))
          .limit(12)
      : Promise.resolve([]),
    getMealFeedForUser({ followingIds, closeFriendOwnerIds }),
    getRecentMealsForUser(userId, 8),
    listUserSavedPlaces(userId, 5),
    listUserSavedItems(userId, 5),
    db.select().from(cities).orderBy(asc(cities.name)),
    db.select({ n: sql<number>`count(*)::int` }).from(places),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(visits)
      .where(eq(visits.userId, userId)),
  ]);

  return {
    cities: cityRows,
    myVisits: myVisits.map((r) => ({
      ...r,
      visit: reviveDates(r.visit, ["date", "createdAt"]),
    })),
    feed: feed.map((r) => ({
      ...r,
      visit: reviveDates(r.visit, ["date", "createdAt"]),
    })),
    feedMeals,
    myMeals,
    savedPlaces,
    savedItems,
    stats: {
      places: Number(placeCount?.n ?? 0),
      visits: Number(myVisitCount?.n ?? 0),
    },
  };
}

export const getPickCatalog = unstable_cache(
  async () => {
    return db
      .select({
        city: cities,
        place: places,
      })
      .from(cities)
      .leftJoin(places, eq(places.cityId, cities.id))
      .orderBy(asc(cities.name), asc(places.name));
  },
  ["pick-catalog"],
  { revalidate: 300, tags: ["places", "cities"] },
);

export async function getItemById(itemId: number) {
  const [item] = await db.select().from(items).where(eq(items.id, itemId)).limit(1);
  return item ? reviveDates(item, ["createdAt"]) : null;
}

export async function getVisitById(visitId: number) {
  const [visit] = await db.select().from(visits).where(eq(visits.id, visitId)).limit(1);
  return visit ? reviveDates(visit, ["date", "createdAt"]) : null;
}

export const getPlaceRating = cache(async (placeId: number) => {
  const rating = await unstable_cache(
    async () => {
      const map = await fetchPlaceRatingAvgs([placeId]);
      return map.get(placeId) ?? { overall: null, visitAvg: null, foodAvg: null };
    },
    ["place-rating", String(placeId)],
    { revalidate: 120, tags: ["places", "visits", "items", `place:${placeId}`] },
  )();
  return rating;
});

export async function getRecentVisitsForUser(userId: string, limit = 5) {
  const rows = await db
    .select({
      visit: visits,
      place: places,
      city: cities,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(visits.userId, userId))
    .orderBy(desc(visits.date))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    visit: reviveDates(r.visit, ["date", "createdAt"]),
  }));
}

export async function getRecentPlaceIdsForUser(userId: string, limit = 10) {
  const rows = await db
    .select({ placeId: visits.placeId })
    .from(visits)
    .where(eq(visits.userId, userId))
    .orderBy(desc(visits.date))
    .limit(limit * 3);

  const seen = new Set<number>();
  const ids: number[] = [];
  for (const row of rows) {
    if (seen.has(row.placeId)) continue;
    seen.add(row.placeId);
    ids.push(row.placeId);
    if (ids.length >= limit) break;
  }
  return ids;
}

export const getPlaceRatings = cache(async (placeIds: number[]) => {
  const ids = [...new Set(placeIds)].filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
  if (ids.length === 0) return new Map<number, PlaceRating>();

  const entries = await unstable_cache(
    async () => {
      const map = await fetchPlaceRatingAvgs(ids);
      return [...map.entries()] as [number, PlaceRating][];
    },
    ["place-ratings", ids.join(",")],
    {
      revalidate: 120,
      tags: ["places", "visits", "items", ...ids.map((id) => `place:${id}`)],
    },
  )();

  return new Map(entries);
});
