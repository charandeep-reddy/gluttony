import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";

export async function getCityBySlug(slug: string) {
  const [city] = await db
    .select()
    .from(cities)
    .where(eq(cities.slug, slug.toLowerCase()))
    .limit(1);
  return city ?? null;
}

export async function getPlaceByCityIdSlug(cityId: number, slug: string) {
  const [place] = await db
    .select()
    .from(places)
    .where(and(eq(places.cityId, cityId), eq(places.slug, slug.toLowerCase())))
    .limit(1);
  return place ?? null;
}
