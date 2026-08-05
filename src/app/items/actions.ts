"use server";

import { requireProfile } from "@/lib/auth";
import { saveItemCore, unsaveItemCore, type SaveItemResult } from "@/db/saved-items";

export type SavedItemActionState = SaveItemResult;

export async function saveItem(
  _prev: SavedItemActionState,
  formData: FormData,
): Promise<SavedItemActionState> {
  const { user, profile } = await requireProfile();
  const itemId = Number(formData.get("itemId"));
  const visibility = String(formData.get("visibility") ?? "public");
  return saveItemCore(user.id, profile.username, itemId, visibility);
}

export async function unsaveItem(
  _prev: SavedItemActionState,
  formData: FormData,
): Promise<SavedItemActionState> {
  const { user, profile } = await requireProfile();
  const itemId = Number(formData.get("itemId"));
  return unsaveItemCore(user.id, profile.username, itemId);
}
