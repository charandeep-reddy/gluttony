"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, items, places, savedItems, visits } from "@/db/schema";
import { requireProfile } from "@/lib/auth";
import { trackEvent } from "@/lib/events";
import { itemHref, placeHref, profileHref } from "@/lib/links";
import { parseVisibility } from "@/lib/visibility";

export type SavedItemActionState = {
  error?: string;
  ok?: boolean;
  saved?: boolean;
  visibility?: string;
};

export async function saveItem(
  _prev: SavedItemActionState,
  formData: FormData,
): Promise<SavedItemActionState> {
  const { user, profile } = await requireProfile();
  const itemId = Number(formData.get("itemId"));
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return { error: "Invalid dish." };
  }

  const visibility = parseVisibility(String(formData.get("visibility") ?? "public"));

  const [row] = await db
    .select({
      item: items,
      visit: visits,
      place: places,
      city: cities,
    })
    .from(items)
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(items.id, itemId))
    .limit(1);
  if (!row) return { error: "Dish not found." };

  try {
    await db
      .insert(savedItems)
      .values({
        userId: user.id,
        itemId,
        visibility,
      })
      .onConflictDoUpdate({
        target: [savedItems.userId, savedItems.itemId],
        set: { visibility },
      });
  } catch {
    return { error: "Could not save dish." };
  }

  await trackEvent("item_saved", {
    userId: user.id,
    properties: { itemId, visibility, placeId: row.place.id },
  });

  revalidateItemPaths(row, profile.username);
  return { ok: true, saved: true, visibility };
}

export async function unsaveItem(
  _prev: SavedItemActionState,
  formData: FormData,
): Promise<SavedItemActionState> {
  const { user, profile } = await requireProfile();
  const itemId = Number(formData.get("itemId"));
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return { error: "Invalid dish." };
  }

  const [row] = await db
    .select({
      item: items,
      visit: visits,
      place: places,
      city: cities,
    })
    .from(items)
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(items.id, itemId))
    .limit(1);

  await db
    .delete(savedItems)
    .where(and(eq(savedItems.userId, user.id), eq(savedItems.itemId, itemId)));

  await trackEvent("item_unsaved", {
    userId: user.id,
    properties: { itemId },
  });

  if (row) {
    revalidateItemPaths(row, profile.username);
  } else {
    revalidatePath("/", "page");
    revalidatePath(profileHref(profile.username), "page");
  }

  return { ok: true, saved: false };
}

function revalidateItemPaths(
  row: {
    item: typeof items.$inferSelect;
    visit: typeof visits.$inferSelect;
    place: typeof places.$inferSelect;
    city: typeof cities.$inferSelect;
  },
  username: string,
) {
  revalidatePath(
    itemHref(row.city.slug, row.place.slug, row.visit.id, row.item.id),
    "page",
  );
  revalidatePath(placeHref(row.city.slug, row.place.slug), "page");
  revalidatePath("/", "page");
  revalidatePath(profileHref(username), "page");
}
