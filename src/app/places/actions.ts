"use server";

import { requireProfile } from "@/lib/auth";
import { savePlaceCore, unsavePlaceCore, type SavePlaceResult } from "@/db/saved-places";
import { quickLogVisitCore, type QuickVisitResult } from "@/db/quick-visit";

export type SavedPlaceActionState = SavePlaceResult;

export async function savePlace(
  _prev: SavedPlaceActionState,
  formData: FormData,
): Promise<SavedPlaceActionState> {
  const { user, profile } = await requireProfile();
  const placeId = Number(formData.get("placeId"));
  const visibility = String(formData.get("visibility") ?? "public");
  return savePlaceCore(user.id, profile.username, placeId, visibility);
}

export async function unsavePlace(
  _prev: SavedPlaceActionState,
  formData: FormData,
): Promise<SavedPlaceActionState> {
  const { user, profile } = await requireProfile();
  const placeId = Number(formData.get("placeId"));
  return unsavePlaceCore(user.id, profile.username, placeId);
}

export async function quickLogVisit(
  placeId: number,
  visibility: string,
): Promise<QuickVisitResult> {
  const { user } = await requireProfile();
  return quickLogVisitCore(user.id, Number(placeId), visibility);
}
