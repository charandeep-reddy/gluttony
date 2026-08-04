/** Normalize and validate a pasted Maps / web URL for storage. */
export function parseMapsUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Deep link to open a place in Maps — stored URL, or search fallback. */
export function mapsDirectionsHref(opts: {
  mapsUrl?: string | null;
  name: string;
  address: string;
}): string {
  if (opts.mapsUrl) return opts.mapsUrl;
  const query = [opts.name, opts.address].filter(Boolean).join(" ").trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
