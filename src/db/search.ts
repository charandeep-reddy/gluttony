import { unstable_cache } from "next/cache";
import { asc, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, profiles, visits } from "@/db/schema";
import { itemHref, placeHref, profileHref, visitHref } from "@/lib/links";

export interface SearchResult {
  type: "city" | "place" | "visit" | "dish" | "people";
  label: string;
  href: string;
  subtitle: string;
  rating: number | null;
  price: number | null;
  matchExcerpt: string | null;
}

function excerpt(text: string | null, term: string): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(term.toLowerCase());
  if (idx === -1) return text.slice(0, 120);
  const start = Math.max(0, idx - 40);
  const end = Math.min(text.length, idx + term.length + 60);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return prefix + text.slice(start, end) + suffix;
}

/** Escape Postgres ILIKE wildcards so a literal "%"/"_" in the query matches literally. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

async function searchUncached(qRaw: string, ratingFloor: number): Promise<SearchResult[]> {
  const q = escapeLike(qRaw);
  const ilike = `%${q}%`;
  const peopleQ = escapeLike(qRaw.replace(/^@+/, "").trim());
  const peopleIlike = peopleQ ? `%${peopleQ}%` : ilike;

  const [cityRows, placeRows, visitRows, dishRows, peopleRows] = await Promise.all([
    db
      .select({
        name: cities.name,
        slug: cities.slug,
        state: cities.state,
        score: sql<number>`CASE WHEN ${cities.name} ILIKE ${q} THEN 10 ELSE 5 END as score`,
      })
      .from(cities)
      .where(or(sql`${cities.name} ILIKE ${ilike}`, sql`${cities.state} ILIKE ${ilike}`))
      .orderBy(sql`score DESC`)
      .limit(4),

    db
      .select({
        id: places.id,
        name: places.name,
        slug: places.slug,
        address: places.address,
        citySlug: cities.slug,
        cityName: cities.name,
        score: sql<number>`
            CASE WHEN ${places.name} ILIKE ${q} THEN 10
                 WHEN ${places.name} ILIKE ${ilike} THEN 5
                 ELSE 3 END as score`,
      })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(or(sql`${places.name} ILIKE ${ilike}`, sql`${places.address} ILIKE ${ilike}`))
      .orderBy(sql`score DESC`)
      .limit(6),

    db
      .select({
        id: visits.id,
        rating: visits.rating,
        review: visits.review,
        date: visits.date,
        placeName: places.name,
        placeSlug: places.slug,
        cityName: cities.name,
        citySlug: cities.slug,
      })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(sql`${visits.review} ILIKE ${ilike} AND ${visits.visibility} = 'public'`)
      .orderBy(desc(visits.date))
      .limit(6),

    db
      .select({
        id: items.id,
        name: items.name,
        price: items.price,
        rating: items.rating,
        review: items.review,
        visitId: visits.id,
        placeName: places.name,
        placeSlug: places.slug,
        cityName: cities.name,
        citySlug: cities.slug,
      })
      .from(items)
      .innerJoin(visits, eq(items.visitId, visits.id))
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(
        sql`
            (${items.name} ILIKE ${ilike} OR ${items.review} ILIKE ${ilike})
            AND ${items.rating} >= ${ratingFloor}
            AND ${visits.visibility} = 'public'
          `,
      )
      .orderBy(desc(items.rating))
      .limit(8),

    peopleQ
      ? db
          .select({
            username: profiles.username,
            displayName: profiles.displayName,
            score: sql<number>`
              CASE
                WHEN ${profiles.username} ILIKE ${peopleQ} THEN 10
                WHEN ${profiles.username} ILIKE ${peopleIlike} THEN 8
                WHEN ${profiles.displayName} ILIKE ${peopleQ} THEN 6
                ELSE 4
              END as score`,
          })
          .from(profiles)
          .where(
            or(
              sql`${profiles.username} ILIKE ${peopleIlike}`,
              sql`${profiles.displayName} ILIKE ${peopleIlike}`,
            ),
          )
          .orderBy(sql`score DESC`, asc(profiles.username))
          .limit(8)
      : Promise.resolve([]),
  ]);

  const results: SearchResult[] = [];

  for (const row of peopleRows) {
    results.push({
      type: "people",
      label: row.displayName,
      href: profileHref(row.username),
      subtitle: `@${row.username}`,
      rating: null,
      price: null,
      matchExcerpt: null,
    });
  }

  for (const row of cityRows) {
    results.push({
      type: "city",
      label: row.name,
      href: `/${row.slug}`,
      subtitle: row.state ?? "",
      rating: null,
      price: null,
      matchExcerpt: null,
    });
  }

  for (const row of placeRows) {
    results.push({
      type: "place",
      label: row.name,
      href: placeHref(row.citySlug, row.slug),
      subtitle: `${row.cityName} · ${row.address}`,
      rating: null,
      price: null,
      matchExcerpt: null,
    });
  }

  for (const row of visitRows) {
    results.push({
      type: "visit",
      label: row.placeName,
      href: visitHref(row.citySlug, row.placeSlug, row.id),
      subtitle: `${row.cityName} · ${row.date?.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`,
      rating: row.rating,
      price: null,
      matchExcerpt: excerpt(row.review, q),
    });
  }

  for (const row of dishRows) {
    results.push({
      type: "dish",
      label: row.name,
      href: itemHref(row.citySlug, row.placeSlug, row.visitId, row.id),
      subtitle: `${row.placeName} · ${row.cityName}`,
      rating: row.rating,
      price: row.price,
      matchExcerpt: excerpt(row.review, q),
    });
  }

  results.sort((a, b) => {
    const order = { people: 4, city: 3, place: 1, dish: 0, visit: 2 };
    return order[a.type] - order[b.type];
  });

  return results;
}

export async function search(term: string, minRating = 0): Promise<SearchResult[]> {
  if (!term.trim()) return [];

  const q = term.trim();
  const ratingFloor = Math.max(0, minRating);

  return unstable_cache(
    () => searchUncached(q, ratingFloor),
    ["search", q.toLowerCase(), String(ratingFloor)],
    { revalidate: 60, tags: ["search"] },
  )();
}
