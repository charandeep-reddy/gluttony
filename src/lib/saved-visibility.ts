import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { closeFriends, savedItems, savedPlaces } from "@/db/schema";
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

function viewerIsCloseFriendExists(authorUserId: string, viewerUserId: string): SQL {
  return sql`exists (
    select 1 from ${closeFriends}
    where ${closeFriends.ownerUserId} = ${authorUserId}
      and ${closeFriends.friendUserId} = ${viewerUserId}
  )`;
}

/** Like profileAuthorSavedFilter but resolves close-friend in SQL (no pre-query). */
export function profileAuthorSavedFilterForViewer(args: {
  authorUserId: string;
  viewerUserId: string | null;
}): SQL {
  const { authorUserId, viewerUserId } = args;
  const ownedByAuthor = eq(savedPlaces.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (!viewerUserId) {
    return and(ownedByAuthor, eq(savedPlaces.visibility, "public"))!;
  }

  return and(
    ownedByAuthor,
    or(
      eq(savedPlaces.visibility, "public"),
      and(
        eq(savedPlaces.visibility, "close_friends"),
        viewerIsCloseFriendExists(authorUserId, viewerUserId),
      ),
    )!,
  )!;
}

/** Like profileAuthorSavedItemsFilter but resolves close-friend in SQL (no pre-query). */
export function profileAuthorSavedItemsFilterForViewer(args: {
  authorUserId: string;
  viewerUserId: string | null;
}): SQL {
  const { authorUserId, viewerUserId } = args;
  const ownedByAuthor = eq(savedItems.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (!viewerUserId) {
    return and(ownedByAuthor, eq(savedItems.visibility, "public"))!;
  }

  return and(
    ownedByAuthor,
    or(
      eq(savedItems.visibility, "public"),
      and(
        eq(savedItems.visibility, "close_friends"),
        viewerIsCloseFriendExists(authorUserId, viewerUserId),
      ),
    )!,
  )!;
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
