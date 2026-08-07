import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, profiles, visits } from "@/db/schema";

const BASE = "https://gluttony.psydevx.app";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cityRows, placeRows, visitRows, profileRows] = await Promise.all([
    db.select({ slug: cities.slug }).from(cities),
    db
      .select({ citySlug: cities.slug, placeSlug: places.slug })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id)),
    db
      .select({
        citySlug: cities.slug,
        placeSlug: places.slug,
        visitId: visits.id,
      })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(visits.visibility, "public")),
    db.select({ username: profiles.username }).from(profiles),
  ]);

  const entries: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/places`, changeFrequency: "daily", priority: 0.8 },
    ...cityRows.map((city) => ({
      url: `${BASE}/${city.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...placeRows.map(({ citySlug, placeSlug }) => ({
      url: `${BASE}/${citySlug}/${placeSlug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...visitRows.map(({ citySlug, placeSlug, visitId }) => ({
      url: `${BASE}/${citySlug}/${placeSlug}/visits/${visitId}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...profileRows.map(({ username }) => ({
      url: `${BASE}/u/${username}`,
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
  ];

  return entries;
}
