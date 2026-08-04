import { db } from "@/db/client";
import { productEvents } from "@/db/schema";

export type ProductEventName =
  | "visit_logged"
  | "meal_logged"
  | "room_vote"
  | "room_closed"
  | "room_created"
  | "room_share"
  | "winner_maps_open"
  | "follow"
  | "unfollow"
  | "place_saved"
  | "place_unsaved"
  | "item_saved"
  | "item_unsaved"
  | "pick_spin"
  | "signup_claimed";

export async function trackEvent(
  name: ProductEventName,
  opts?: {
    userId?: string | null;
    guestKey?: string | null;
    properties?: Record<string, unknown>;
  },
): Promise<void> {
  try {
    await db.insert(productEvents).values({
      name,
      userId: opts?.userId ?? null,
      guestKey: opts?.guestKey ?? null,
      properties: opts?.properties ? JSON.stringify(opts.properties) : null,
    });
  } catch {
    // Analytics must never break the product path.
  }
}
