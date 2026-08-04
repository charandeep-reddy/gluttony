import { and, eq, inArray, or, type SQL } from "drizzle-orm";
import { visits } from "@/db/schema";

export const VISIBILITIES = ["public", "circle"] as const;
export type VisitVisibility = (typeof VISIBILITIES)[number];

export function isVisitVisibility(value: string): value is VisitVisibility {
  return (VISIBILITIES as readonly string[]).includes(value);
}

/** Stale "private" (and anything unknown) becomes circle — followers-only. */
export function parseVisibility(raw: string | null | undefined): VisitVisibility {
  const v = (raw ?? "public").trim().toLowerCase();
  if (v === "public") return "public";
  if (v === "circle" || v === "private") return "circle";
  return isVisitVisibility(v) ? v : "public";
}

/** Public catalog rows (legacy + explicit public). */
export function publicVisitsFilter(): SQL {
  return eq(visits.visibility, "public");
}

/**
 * Visits the viewer may see:
 * - own visits (any visibility)
 * - public visits
 * - circle visits from people they follow
 */
export function visibleVisitsFilter(
  viewerUserId: string | null,
  followingUserIds: string[] = [],
): SQL {
  if (!viewerUserId) return publicVisitsFilter();

  const parts: SQL[] = [eq(visits.visibility, "public"), eq(visits.userId, viewerUserId)];

  if (followingUserIds.length > 0) {
    parts.push(
      and(eq(visits.visibility, "circle"), inArray(visits.userId, followingUserIds))!,
    );
  }

  return or(...parts)!;
}

export function canViewVisit(args: {
  visibility: string;
  ownerUserId: string | null;
  viewerUserId: string | null;
  viewerFollowsOwner: boolean;
}): boolean {
  const { visibility, ownerUserId, viewerUserId, viewerFollowsOwner } = args;
  if (viewerUserId && ownerUserId && viewerUserId === ownerUserId) return true;
  if (visibility === "public") return true;
  if (visibility === "circle") return viewerFollowsOwner;
  return false;
}

/**
 * Visits on a specific author's profile the viewer may see.
 * Owner: all. Follower: public + circle. Else: public only.
 */
export function profileAuthorVisitsFilter(args: {
  authorUserId: string;
  viewerUserId: string | null;
  viewerFollowsAuthor: boolean;
}): SQL {
  const { authorUserId, viewerUserId, viewerFollowsAuthor } = args;
  const ownedByAuthor = eq(visits.userId, authorUserId);

  if (viewerUserId && viewerUserId === authorUserId) {
    return ownedByAuthor;
  }

  if (viewerFollowsAuthor) {
    return and(ownedByAuthor, inArray(visits.visibility, ["public", "circle"]))!;
  }

  return and(ownedByAuthor, eq(visits.visibility, "public"))!;
}
