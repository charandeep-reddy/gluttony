import { cache } from "react";
import { revalidatePath } from "next/cache";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, savedItems, visits } from "@/db/schema";
import { profileAuthorSavedItemsFilter } from "@/lib/saved-visibility";
import { parseVisibility } from "@/lib/visibility";
import { trackEvent } from "@/lib/events";
import { itemHref, placeHref, profileHref } from "@/lib/links";

type Row = Record<string, unknown>;

const reviveDates = <T extends Row>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of keys) {
    const value = out[key];
    if (typeof value === "string") out[key] = new Date(value);
  }
  return out as T;
};

export type SavedItemRow = {
  saved: typeof savedItems.$inferSelect;
  item: typeof items.$inferSelect;
  visit: typeof visits.$inferSelect;
  place: typeof places.$inferSelect;
  city: typeof cities.$inferSelect;
};

export const getSavedItemForUser = cache(async (userId: string, itemId: number) => {
  const [row] = await db
    .select()
    .from(savedItems)
    .where(and(eq(savedItems.userId, userId), eq(savedItems.itemId, itemId)))
    .limit(1);
  return row ?? null;
});

export async function listUserSavedItems(
  userId: string,
  limit = 50,
): Promise<SavedItemRow[]> {
  const rows = await db
    .select({
      saved: savedItems,
      item: items,
      visit: visits,
      place: places,
      city: cities,
    })
    .from(savedItems)
    .innerJoin(items, eq(savedItems.itemId, items.id))
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(savedItems.userId, userId))
    .orderBy(desc(savedItems.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    saved: reviveDates(r.saved, ["createdAt"]),
    visit: reviveDates(r.visit, ["date", "createdAt"]),
  }));
}

export async function listProfileSavedItems(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
  limit?: number;
}): Promise<SavedItemRow[]> {
  const { profileUserId, viewerUserId, viewerIsCloseFriend, limit = 40 } = args;

  const rows = await db
    .select({
      saved: savedItems,
      item: items,
      visit: visits,
      place: places,
      city: cities,
    })
    .from(savedItems)
    .innerJoin(items, eq(savedItems.itemId, items.id))
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(
      profileAuthorSavedItemsFilter({
        authorUserId: profileUserId,
        viewerUserId,
        viewerIsCloseFriend,
      }),
    )
    .orderBy(desc(savedItems.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    saved: reviveDates(r.saved, ["createdAt"]),
    visit: reviveDates(r.visit, ["date", "createdAt"]),
  }));
}

export type SaveItemResult = {
  error?: string;
  ok?: boolean;
  saved?: boolean;
  visibility?: string;
};

type ItemJoinRow = {
  item: typeof items.$inferSelect;
  visit: typeof visits.$inferSelect;
  place: typeof places.$inferSelect;
  city: typeof cities.$inferSelect;
};

async function getItemJoinRow(itemId: number): Promise<ItemJoinRow | null> {
  const [row] = await db
    .select({ item: items, visit: visits, place: places, city: cities })
    .from(items)
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(items.id, itemId))
    .limit(1);
  return row ?? null;
}

function revalidateSavedItemPaths(row: ItemJoinRow, username: string) {
  revalidatePath(itemHref(row.city.slug, row.place.slug, row.visit.id, row.item.id), "page");
  revalidatePath(placeHref(row.city.slug, row.place.slug), "page");
  revalidatePath("/", "page");
  revalidatePath(profileHref(username), "page");
}

export async function saveItemCore(
  userId: string,
  username: string,
  itemId: number,
  visibilityRaw: string,
): Promise<SaveItemResult> {
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Invalid dish." };
  const visibility = parseVisibility(visibilityRaw);

  const row = await getItemJoinRow(itemId);
  if (!row) return { error: "Dish not found." };

  try {
    await db
      .insert(savedItems)
      .values({ userId, itemId, visibility })
      .onConflictDoUpdate({
        target: [savedItems.userId, savedItems.itemId],
        set: { visibility },
      });
  } catch {
    return { error: "Could not save dish." };
  }

  await trackEvent("item_saved", {
    userId,
    properties: { itemId, visibility, placeId: row.place.id },
  });
  revalidateSavedItemPaths(row, username);
  return { ok: true, saved: true, visibility };
}

export async function unsaveItemCore(
  userId: string,
  username: string,
  itemId: number,
): Promise<SaveItemResult> {
  if (!Number.isInteger(itemId) || itemId <= 0) return { error: "Invalid dish." };

  const row = await getItemJoinRow(itemId);

  await db
    .delete(savedItems)
    .where(and(eq(savedItems.userId, userId), eq(savedItems.itemId, itemId)));

  await trackEvent("item_unsaved", { userId, properties: { itemId } });

  if (row) {
    revalidateSavedItemPaths(row, username);
  } else {
    revalidatePath("/", "page");
    revalidatePath(profileHref(username), "page");
  }

  return { ok: true, saved: false };
}

export async function countVisibleProfileSavedItems(args: {
  profileUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(savedItems)
    .where(
      profileAuthorSavedItemsFilter({
        authorUserId: args.profileUserId,
        viewerUserId: args.viewerUserId,
        viewerIsCloseFriend: args.viewerIsCloseFriend,
      }),
    );
  return Number(row?.n ?? 0);
}
