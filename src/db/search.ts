import { desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { itemHref, placeHref, visitHref } from "@/lib/links";

export interface SearchResult {
  type: "city" | "place" | "visit" | "dish";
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

export async function search(
  term: string,
  minRating = 0,
  maxPrice = 0,
  minPrice = 0,
): Promise<SearchResult[]> {
    if (!term.trim()) return [];

    const q = term.trim();
    const ilike = `%${q}%`;
    const ratingFloor = Math.max(0, minRating);

    const [cityRows, placeRows, visitRows, dishRows] = await Promise.all([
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
        .where(sql`${visits.review} ILIKE ${ilike}`)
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
            AND (${items.price} IS NULL OR ${items.price} <= ${maxPrice || 999999})
            AND (${items.price} IS NULL OR ${items.price} >= ${minPrice || 0})
            AND ${items.rating} >= ${ratingFloor}
          `,
        )
        .orderBy(desc(items.rating))
        .limit(8),
    ]);

    const results: SearchResult[] = [];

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
      const order = { city: 3, place: 1, dish: 0, visit: 2 };
      return order[a.type] - order[b.type];
    });

    return results;
}
