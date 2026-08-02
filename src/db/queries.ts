import { cache } from "react";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";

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
