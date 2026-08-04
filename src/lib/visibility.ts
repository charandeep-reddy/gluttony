import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { closeFriends, homeMeals, visits } from "@/db/schema";

export const VISIBILITIES = ["public", "close_friends"] as const;
export type VisitVisibility = (typeof VISIBILITIES)[number];

export function isVisitVisibility(value: string): value is VisitVisibility {
  return (VISIBILITIES as readonly string[]).includes(value);
}

/** Map legacy circle/private → close_friends. Unknown → public. */
export function parseVisibility(raw: string | null | undefined): VisitVisibility {
  const v = (raw ?? "public").trim().toLowerCase();
  if (v === "public") return "public";
  if (v === "close_friends" || v === "circle" || v === "private") return "close_friends";
  return isVisitVisibility(v) ? v : "public";
}

export function visibilityLabel(visibility: string): string {
  const v = parseVisibility(visibility);
  return v === "close_friends" ? "Close friends" : "Public";
}

/** Public catalog rows (legacy + explicit public). */
export function publicVisitsFilter(): SQL {
  return eq(visits.visibility, "public");
}

/**
 * Visits the viewer may see:
 * - own visits (any visibility)
 * - public visits
 * - close_friends visits from owners who listed the viewer
 */
export function visibleVisitsFilter(
  viewerUserId: string | null,
  closeFriendOwnerIds: string[] = [],
): SQL {
  if (!viewerUserId) return publicVisitsFilter();

  const parts: SQL[] = [eq(visits.visibility, "public"), eq(visits.userId, viewerUserId)];

  if (closeFriendOwnerIds.length > 0) {
    parts.push(
      and(
        eq(visits.visibility, "close_friends"),
        inArray(visits.userId, closeFriendOwnerIds),
      )!,
    );
  }

  return or(...parts)!;
}

export function canViewVisit(args: {
  visibility: string;
  ownerUserId: string | null;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): boolean {
  const { visibility, ownerUserId, viewerUserId, viewerIsCloseFriend } = args;
  if (viewerUserId && ownerUserId && viewerUserId === ownerUserId) return true;
  const v = parseVisibility(visibility);
  if (v === "public") return true;
  if (v === "close_friends") return viewerIsCloseFriend;
  return false;
}

/**
 * Visits on a specific author's profile the viewer may see.
 * Owner: all. Close friend: public + close_friends. Else: public only.
 */
export function profileAuthorVisitsFilter(args: {
  authorUserId: string;
  viewerUserId: string | null;
  viewerIsCloseFriend: boolean;
}): SQL {
  const { authorUserId, viewerUserId, viewerIsCloseFriend } = args;
  const ownedByAuthor = eq(visits.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (viewerIsCloseFriend) {
    return and(ownedByAuthor, inArray(visits.visibility, ["public", "close_friends"]))!;
  }

  return and(ownedByAuthor, eq(visits.visibility, "public"))!;
}

function viewerIsCloseFriendExists(authorUserId: string, viewerUserId: string): SQL {
  return sql`exists (
    select 1 from ${closeFriends}
    where ${closeFriends.ownerUserId} = ${authorUserId}
      and ${closeFriends.friendUserId} = ${viewerUserId}
  )`;
}

/** Like profileAuthorVisitsFilter but resolves close-friend in SQL (no pre-query). */
export function profileAuthorVisitsFilterForViewer(args: {
  authorUserId: string;
  viewerUserId: string | null;
}): SQL {
  const { authorUserId, viewerUserId } = args;
  const ownedByAuthor = eq(visits.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (!viewerUserId) {
    return and(ownedByAuthor, eq(visits.visibility, "public"))!;
  }

  return and(
    ownedByAuthor,
    or(
      eq(visits.visibility, "public"),
      and(
        eq(visits.visibility, "close_friends"),
        viewerIsCloseFriendExists(authorUserId, viewerUserId),
      ),
    )!,
  )!;
}

/** Public home-meal rows (legacy + explicit public). */
export function publicMealsFilter(): SQL {
  return eq(homeMeals.visibility, "public");
}

/**
 * Meals the viewer may see:
 * - own meals (any visibility)
 * - public meals
 * - close_friends meals from owners who listed the viewer
 */
export function visibleMealsFilter(
  viewerUserId: string | null,
  closeFriendOwnerIds: string[] = [],
): SQL {
  if (!viewerUserId) return publicMealsFilter();

  const parts: SQL[] = [eq(homeMeals.visibility, "public"), eq(homeMeals.userId, viewerUserId)];

  if (closeFriendOwnerIds.length > 0) {
    parts.push(
      and(
        eq(homeMeals.visibility, "close_friends"),
        inArray(homeMeals.userId, closeFriendOwnerIds),
      )!,
    );
  }

  return or(...parts)!;
}

/** Meals on a specific author's profile the viewer may see (close-friend resolved in SQL). */
export function profileAuthorMealsFilterForViewer(args: {
  authorUserId: string;
  viewerUserId: string | null;
}): SQL {
  const { authorUserId, viewerUserId } = args;
  const ownedByAuthor = eq(homeMeals.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (!viewerUserId) {
    return and(ownedByAuthor, eq(homeMeals.visibility, "public"))!;
  }

  return and(
    ownedByAuthor,
    or(
      eq(homeMeals.visibility, "public"),
      and(
        eq(homeMeals.visibility, "close_friends"),
        viewerIsCloseFriendExists(authorUserId, viewerUserId),
      ),
    )!,
  )!;
}
