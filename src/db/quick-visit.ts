import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db/client";
import { places, visits } from "@/db/schema";
import { trackEvent } from "@/lib/events";
import { parseVisibility } from "@/lib/visibility";

export type QuickVisitResult = { ok: true; visitId: number } | { error: string };

/**
 * "I've been here": one self-reported visit with today's date and the chosen
 * visibility. Rating stays 0 and the note empty; both can be added later from
 * the visit's edit page. Nothing here checks the user's location.
 */
export async function quickLogVisitCore(
  userId: string,
  placeId: number,
  visibilityRaw: string,
): Promise<QuickVisitResult> {
  if (!Number.isInteger(placeId) || placeId <= 0) return { error: "Place not found." };
  const [place] = await db.select().from(places).where(eq(places.id, placeId)).limit(1);
  if (!place) return { error: "Place not found." };

  const visibility = parseVisibility(visibilityRaw);
  const [visit] = await db
    .insert(visits)
    .values({ placeId, userId, date: new Date(), review: null, rating: 0, visibility })
    .returning({ id: visits.id });

  await trackEvent("visit_logged", {
    userId,
    properties: { visitId: visit.id, placeId, visibility, quick: true },
  });

  for (const tag of ["visits", "places", "home", `place:${placeId}`, `city:${place.cityId}`]) {
    revalidateTag(tag, "max");
  }
  revalidatePath("/me");
  return { ok: true, visitId: visit.id };
}
