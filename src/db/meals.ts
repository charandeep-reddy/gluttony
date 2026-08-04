import { unstable_cache } from "next/cache";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import { homeMeals, profiles } from "@/db/schema";
import { publicMealsFilter } from "@/lib/visibility";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

export async function getMealById(mealId: number) {
  const [meal] = await db.select().from(homeMeals).where(eq(homeMeals.id, mealId)).limit(1);
  return meal ? reviveDates(meal, ["date", "createdAt"]) : null;
}

export async function getRecentMealsForUser(userId: string, limit = 5) {
  const rows = await db
    .select()
    .from(homeMeals)
    .where(eq(homeMeals.userId, userId))
    .orderBy(desc(homeMeals.date))
    .limit(limit);

  return rows.map((meal) => reviveDates(meal, ["date", "createdAt"]));
}

export async function listMyMeals(userId: string, limit = 100) {
  const rows = await db
    .select()
    .from(homeMeals)
    .where(eq(homeMeals.userId, userId))
    .orderBy(desc(homeMeals.date))
    .limit(limit);

  return rows.map((meal) => reviveDates(meal, ["date", "createdAt"]));
}

/** Recent public meals for the guest home page (anyone's cooking). */
export async function getPublicHomeMeals(limit = 6) {
  const meals = await unstable_cache(
    async () => {
      const rows = await db
        .select({
          meal: homeMeals,
          profile: {
            username: profiles.username,
            displayName: profiles.displayName,
          },
        })
        .from(homeMeals)
        .innerJoin(profiles, eq(homeMeals.userId, profiles.userId))
        .where(publicMealsFilter())
        .orderBy(desc(homeMeals.date))
        .limit(limit);

      return rows.map(({ meal, profile }) => ({
        meal: reviveDates(meal, ["date", "createdAt"]),
        profile,
      }));
    },
    ["public-home-meals"],
    { revalidate: 60, tags: ["meals", "home"] },
  )();

  return meals;
}

/**
 * Feed meals: public meals from followed palates + close_friends meals from
 * owners who listed the viewer. Plain (uncached) — called per render from
 * the signed-in home, alongside the visits feed.
 */
export async function getMealFeedForUser(args: {
  followingIds: string[];
  closeFriendOwnerIds: string[];
  limit?: number;
}) {
  const { followingIds, closeFriendOwnerIds, limit = 12 } = args;

  const parts: ReturnType<typeof or>[] = [];
  if (followingIds.length > 0) {
    parts.push(
      and(
        inArray(homeMeals.userId, followingIds),
        eq(homeMeals.visibility, "public"),
      ),
    );
  }
  if (closeFriendOwnerIds.length > 0) {
    parts.push(
      and(
        inArray(homeMeals.userId, closeFriendOwnerIds),
        eq(homeMeals.visibility, "close_friends"),
      ),
    );
  }
  const filter =
    parts.length === 0 ? null : parts.length === 1 ? parts[0]! : or(...parts)!;

  if (!filter) return [];

  const rows = await db
    .select()
    .from(homeMeals)
    .where(filter)
    .orderBy(desc(homeMeals.date))
    .limit(limit);

  return rows.map((meal) => reviveDates(meal, ["date", "createdAt"]));
}
