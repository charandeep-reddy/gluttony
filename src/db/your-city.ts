import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, visits } from "@/db/schema";

export type VisitedPlaceRow = {
  place: typeof places.$inferSelect;
  city: typeof cities.$inferSelect;
  /** Number of visit entries the user logged at this place. */
  visitCount: number;
  lastVisit: Date;
  /** True if any entry here is Close friends only. */
  hasPrivate: boolean;
};

/**
 * Places the signed-in user has logged a visit at — one row per distinct place,
 * so "N places" is a real deduplicated count and visits are counted separately.
 * Visits are self-reported entries; nothing here is location-verified.
 */
export async function listUserVisitedPlaces(userId: string, limit = 100): Promise<VisitedPlaceRow[]> {
  const rows = await db
    .select({
      place: places,
      city: cities,
      visitCount: sql<number>`count(${visits.id})::int`,
      lastVisit: sql<string>`max(${visits.date})`,
      hasPrivate: sql<boolean>`bool_or(${visits.visibility} <> 'public')`,
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(visits.userId, userId))
    .groupBy(places.id, cities.id)
    .orderBy(desc(sql`max(${visits.date})`))
    .limit(limit);

  return rows.map((r) => ({ ...r, lastVisit: new Date(r.lastVisit) }));
}
