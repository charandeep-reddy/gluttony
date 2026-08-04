export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function placeHref(citySlug: string, slug: string): string {
  return `/${citySlug}/${slug}`;
}

export function placeItemsHref(citySlug: string, slug: string): string {
  return `${placeHref(citySlug, slug)}/items`;
}

export function visitHref(citySlug: string, slug: string, visitId: number): string {
  return `${placeHref(citySlug, slug)}/visits/${visitId}`;
}

export function itemHref(citySlug: string, slug: string, visitId: number, itemId: number): string {
  return `${visitHref(citySlug, slug, visitId)}/items/${itemId}`;
}

/** Public taste profile — under /u to avoid colliding with city slugs. */
export function profileHref(username: string): string {
  return `/u/${username.toLowerCase()}`;
}

export function profileFollowersHref(username: string): string {
  return `${profileHref(username)}/followers`;
}

export function profileFollowingHref(username: string): string {
  return `${profileHref(username)}/following`;
}

export function logVisitHref(opts?: { placeId?: number }): string {
  if (opts?.placeId) return `/admin/visit/new?placeId=${opts.placeId}`;
  return "/admin/visit/new";
}
