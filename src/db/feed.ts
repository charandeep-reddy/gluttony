import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { authUsers, cities, places, profiles, savedPlaces, visits } from "@/db/schema";
import { creatorEmails } from "@/lib/auth";

export type FeedPost = {
  visit: { id: number; date: Date; review: string | null; image: string };
  place: { id: number; name: string; slug: string; address: string; mapsUrl: string | null; image: string | null };
  city: { name: string; slug: string };
  author: { username: string; displayName: string } | null;
};

/**
 * Public feed: a visit is a post only when ALL of these hold.
 *  - visibility is exactly "public" (Close friends is never selected here)
 *  - it has a photo
 *  - its author is an invited creator (CREATOR_EMAILS / ADMIN_EMAILS)
 * Everything else, including every existing plain visit, is untouched and stays
 * where it already shows (place page, profile, home).
 */
export async function getPublicFeed(limit = 20): Promise<FeedPost[]> {
  const creators = creatorEmails();
  if (creators.length === 0) return [];

  const rows = await db
    .select({
      visit: { id: visits.id, date: visits.date, review: visits.review, image: visits.image },
      place: {
        id: places.id,
        name: places.name,
        slug: places.slug,
        address: places.address,
        mapsUrl: places.mapsUrl,
        image: places.image,
      },
      city: { name: cities.name, slug: cities.slug },
      author: { username: profiles.username, displayName: profiles.displayName },
    })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .innerJoin(authUsers, eq(visits.userId, authUsers.id))
    .leftJoin(profiles, eq(profiles.userId, visits.userId))
    .where(
      and(
        eq(visits.visibility, "public"),
        isNotNull(visits.image),
        inArray(sql`lower(${authUsers.email})`, creators),
      ),
    )
    .orderBy(desc(visits.date), desc(visits.id))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    visit: { ...r.visit, image: r.visit.image! },
    author: r.author?.username ? r.author : null,
  }));
}

/** Which of these places the viewer has already saved. */
export async function getSavedPlaceIds(userId: string, placeIds: number[]): Promise<Set<number>> {
  if (placeIds.length === 0) return new Set();
  const rows = await db
    .select({ placeId: savedPlaces.placeId })
    .from(savedPlaces)
    .where(and(eq(savedPlaces.userId, userId), inArray(savedPlaces.placeId, placeIds)));
  return new Set(rows.map((r) => r.placeId));
}
