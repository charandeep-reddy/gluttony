import { cache } from "react";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { computePlaceRating, type PlaceRating } from "@/lib/rating";

const REVALIDATE = 60;

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

const fetchCityBySlug = unstable_cache(
  async (slug: string) => {
    const [city] = await db.select().from(cities).where(eq(cities.slug, slug.toLowerCase())).limit(1);
    return city ?? null;
  },
  ["gluttony-city"],
  { revalidate: REVALIDATE },
);

const fetchPlaceByCityIdSlug = unstable_cache(
  async (cityId: number, slug: string) => {
    const [place] = await db
      .select()
      .from(places)
      .where(and(eq(places.cityId, cityId), eq(places.slug, slug.toLowerCase())))
      .limit(1);
    return place ?? null;
  },
  ["gluttony-place"],
  { revalidate: REVALIDATE },
);

const fetchVisitsByPlace = unstable_cache(
  async (placeId: number) => {
    return db.select().from(visits).where(eq(visits.placeId, placeId)).orderBy(desc(visits.date));
  },
  ["gluttony-visits"],
  { revalidate: REVALIDATE },
);

const fetchItemsByVisit = unstable_cache(
  async (visitId: number) => {
    return db
      .select()
      .from(items)
      .where(eq(items.visitId, visitId))
      .orderBy(desc(items.createdAt));
  },
  ["gluttony-items-visit"],
  { revalidate: REVALIDATE },
);

const fetchItemsByPlace = unstable_cache(
  async (cityId: number, slug: string) => {
    return db
      .select({ item: items, visitId: visits.id, visitDate: visits.date })
      .from(items)
      .innerJoin(visits, eq(items.visitId, visits.id))
      .innerJoin(places, eq(visits.placeId, places.id))
      .where(and(eq(places.cityId, cityId), eq(places.slug, slug.toLowerCase())))
      .orderBy(desc(visits.date), desc(items.createdAt));
  },
  ["gluttony-items-place"],
  { revalidate: REVALIDATE },
);

const fetchPlacesByCity = unstable_cache(
  async (cityId: number) => {
    return db
      .select({ place: places, visitCount: sql<number>`count(${visits.id})` })
      .from(places)
      .leftJoin(visits, eq(visits.placeId, places.id))
      .where(eq(places.cityId, cityId))
      .groupBy(places.id)
      .orderBy(asc(places.name));
  },
  ["gluttony-places-city"],
  { revalidate: REVALIDATE },
);

const fetchItemById = unstable_cache(
  async (itemId: number) => {
    const [item] = await db.select().from(items).where(eq(items.id, itemId)).limit(1);
    return item ?? null;
  },
  ["gluttony-item"],
  { revalidate: REVALIDATE },
);

const fetchVisitById = unstable_cache(
  async (visitId: number) => {
    const [visit] = await db.select().from(visits).where(eq(visits.id, visitId)).limit(1);
    return visit ?? null;
  },
  ["gluttony-visit"],
  { revalidate: REVALIDATE },
);

async function fetchPlaceRatingAvgs(placeIds: number[]) {
  if (placeIds.length === 0) return new Map<number, PlaceRating>();

  const [visitRows, foodRows] = await Promise.all([
    db
      .select({
        placeId: visits.placeId,
        avg: sql<number | null>`avg(case when ${visits.rating} > 0 then ${visits.rating} end)`,
      })
      .from(visits)
      .where(inArray(visits.placeId, placeIds))
      .groupBy(visits.placeId),
    db
      .select({
        placeId: visits.placeId,
        avg: sql<number | null>`avg(case when ${items.rating} > 0 then ${items.rating} end)`,
      })
      .from(items)
      .innerJoin(visits, eq(items.visitId, visits.id))
      .where(inArray(visits.placeId, placeIds))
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

const fetchPlaceRating = unstable_cache(
  async (placeId: number) => {
    const map = await fetchPlaceRatingAvgs([placeId]);
    return map.get(placeId) ?? { overall: null, visitAvg: null, foodAvg: null };
  },
  ["gluttony-place-rating"],
  { revalidate: REVALIDATE },
);

const fetchPlaceRatings = unstable_cache(
  async (placeIdsKey: string) => {
    const placeIds = placeIdsKey
      .split(",")
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    const map = await fetchPlaceRatingAvgs(placeIds);
    return Object.fromEntries(map.entries()) as Record<number, PlaceRating>;
  },
  ["gluttony-place-ratings"],
  { revalidate: REVALIDATE },
);

export const getCityBySlug = cache((slug: string) => fetchCityBySlug(slug));
export const getPlaceByCityIdSlug = cache((cityId: number, slug: string) =>
  fetchPlaceByCityIdSlug(cityId, slug),
);
export const getVisitsByPlace = cache((placeId: number) =>
  fetchVisitsByPlace(placeId).then((rows) => rows.map((r) => reviveDates(r, ["date", "createdAt"]))),
);
export const getItemsByVisit = cache((visitId: number) =>
  fetchItemsByVisit(visitId).then((rows) => rows.map((r) => reviveDates(r, ["createdAt"]))),
);
export const getItemsByPlace = cache((cityId: number, slug: string) =>
  fetchItemsByPlace(cityId, slug).then((rows) =>
    rows.map((r) => reviveDates(r, ["visitDate"])),
  ),
);
export const getPlacesByCity = cache((cityId: number) => fetchPlacesByCity(cityId));
export const getItemById = cache((itemId: number) =>
  fetchItemById(itemId).then((item) => (item ? reviveDates(item, ["createdAt"]) : null)),
);
export const getVisitById = cache((visitId: number) =>
  fetchVisitById(visitId).then((visit) =>
    visit ? reviveDates(visit, ["date", "createdAt"]) : null,
  ),
);
export const getPlaceRating = cache((placeId: number) => fetchPlaceRating(placeId));
export const getPlaceRatings = cache((placeIds: number[]) => {
  const ids = [...new Set(placeIds)].filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
  if (ids.length === 0) return Promise.resolve(new Map<number, PlaceRating>());
  const key = ids.join(",");
  return fetchPlaceRatings(key).then((obj) => {
    const map = new Map<number, PlaceRating>();
    for (const [k, v] of Object.entries(obj)) map.set(Number(k), v);
    return map;
  });
});
