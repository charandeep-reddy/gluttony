"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, savedPlaces } from "@/db/schema";
import { requireProfile } from "@/lib/auth";
import { trackEvent } from "@/lib/events";
import { placeHref, profileHref } from "@/lib/links";
import { parseVisibility } from "@/lib/visibility";

export type SavedPlaceActionState = {
  error?: string;
  ok?: boolean;
  saved?: boolean;
  visibility?: string;
};

export async function savePlace(
  _prev: SavedPlaceActionState,
  formData: FormData,
): Promise<SavedPlaceActionState> {
  const { user, profile } = await requireProfile();
  const placeId = Number(formData.get("placeId"));
  if (!Number.isInteger(placeId) || placeId <= 0) {
    return { error: "Invalid place." };
  }

  const visibility = parseVisibility(String(formData.get("visibility") ?? "public"));

  const [placeRow] = await db
    .select({ place: places, city: cities })
    .from(places)
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(places.id, placeId))
    .limit(1);
  if (!placeRow) return { error: "Place not found." };

  try {
    await db
      .insert(savedPlaces)
      .values({
        userId: user.id,
        placeId,
        visibility,
      })
      .onConflictDoUpdate({
        target: [savedPlaces.userId, savedPlaces.placeId],
        set: { visibility },
      });
  } catch {
    return { error: "Could not save place." };
  }

  await trackEvent("place_saved", {
    userId: user.id,
    properties: { placeId, visibility },
  });

  revalidatePlacePaths(placeRow.city.slug, placeRow.place.slug, profile.username);
  return { ok: true, saved: true, visibility };
}

export async function unsavePlace(
  _prev: SavedPlaceActionState,
  formData: FormData,
): Promise<SavedPlaceActionState> {
  const { user, profile } = await requireProfile();
  const placeId = Number(formData.get("placeId"));
  if (!Number.isInteger(placeId) || placeId <= 0) {
    return { error: "Invalid place." };
  }

  const [placeRow] = await db
    .select({ place: places, city: cities })
    .from(places)
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(eq(places.id, placeId))
    .limit(1);

  await db
    .delete(savedPlaces)
    .where(and(eq(savedPlaces.userId, user.id), eq(savedPlaces.placeId, placeId)));

  await trackEvent("place_unsaved", {
    userId: user.id,
    properties: { placeId },
  });

  if (placeRow) {
    revalidatePlacePaths(placeRow.city.slug, placeRow.place.slug, profile.username);
  } else {
    revalidatePath("/", "page");
    revalidatePath("/rooms/new", "page");
    revalidatePath(profileHref(profile.username), "page");
  }

  return { ok: true, saved: false };
}

function revalidatePlacePaths(citySlug: string, placeSlug: string, username: string) {
  revalidatePath(placeHref(citySlug, placeSlug), "page");
  revalidatePath("/", "page");
  revalidatePath("/rooms/new", "page");
  revalidatePath(profileHref(username), "page");
}
