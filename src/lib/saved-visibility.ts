import { and, eq, inArray, type SQL } from "drizzle-orm";
import { savedItems, savedPlaces } from "@/db/schema";
import { parseVisibility, type VisitVisibility } from "@/lib/visibility";

export type SavedPlaceVisibility = VisitVisibility;

export function savedVisibilityLabel(visibility: string): string {
  const v = parseVisibility(visibility);
  return v === "close_friends" ? "Close friends" : "Public";
}

/** Saved places the viewer may see on an author's profile. */
export function profileAuthorSavedFilter(args: {
  authorUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): SQL {
  const { authorUserId, viewerUserId, viewerIsCloseFriend } = args;
  const ownedByAuthor = eq(savedPlaces.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (viewerIsCloseFriend) {
    return and(
      ownedByAuthor,
      inArray(savedPlaces.visibility, ["public", "close_friends"]),
    )!;
  }

  return and(ownedByAuthor, eq(savedPlaces.visibility, "public"))!;
}

/** Saved items the viewer may see on an author's profile. */
export function profileAuthorSavedItemsFilter(args: {
  authorUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): SQL {
  const { authorUserId, viewerUserId, viewerIsCloseFriend } = args;
  const ownedByAuthor = eq(savedItems.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (viewerIsCloseFriend) {
    return and(
      ownedByAuthor,
      inArray(savedItems.visibility, ["public", "close_friends"]),
    )!;
  }

  return and(ownedByAuthor, eq(savedItems.visibility, "public"))!;
}

export function canViewSavedPlace(args: {
  visibility: string;
  ownerUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): boolean {
  const { visibility, ownerUserId, viewerUserId, viewerIsCloseFriend } = args;
  if (viewerUserId && viewerUserId === ownerUserId) return true;
  const v = parseVisibility(visibility);
  if (v === "public") return true;
  if (v === "close_friends") return viewerIsCloseFriend;
  return false;
}
