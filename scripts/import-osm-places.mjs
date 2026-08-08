/**
 * Import real eateries from OpenStreetMap into the places catalog.
 *
 * Additive only — never truncates (unlike scripts/seed.mjs, which wipes
 * items/visits/places/cities). Existing rows are matched on (city, slug) and
 * left alone, so re-running is safe.
 *
 *   node --env-file=.env scripts/import-osm-places.mjs                 # dry run
 *   node --env-file=.env scripts/import-osm-places.mjs --apply
 *   node --env-file=.env scripts/import-osm-places.mjs --city=Anantapur \
 *     --state="Andhra Pradesh" --lat=14.6819 --lon=77.6006 --radius=15000 --apply
 *
 * Data © OpenStreetMap contributors, ODbL. Coverage varies a lot by town —
 * this imports what OSM actually knows, which is not the same as every
 * restaurant that exists.
 */
import postgres from "postgres";

const args = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

const apply = args.apply === true;
const city = args.city ?? "Anantapur";
const state = args.state ?? "Andhra Pradesh";
const lat = Number(args.lat ?? 14.6819);
const lon = Number(args.lon ?? 77.6006);
const radius = Number(args.radius ?? 15000);

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const AMENITIES = "^(restaurant|fast_food|cafe|ice_cream|bar|pub|food_court)$";

const query = `[out:json][timeout:90];
(
  node["amenity"~"${AMENITIES}"](around:${radius},${lat},${lon});
  way["amenity"~"${AMENITIES}"](around:${radius},${lat},${lon});
);
out center tags;`;

console.log(`Querying OSM around ${lat},${lon} (${radius}m)…`);
const res = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: {
    "Content-Type": "application/x-www-form-urlencoded",
    // Overpass answers 406 to requests without a real User-Agent.
    "User-Agent": "gluttony-place-import/1.0",
  },
  body: `data=${encodeURIComponent(query)}`,
});
if (!res.ok) {
  console.error(`Overpass returned ${res.status}`);
  process.exit(1);
}
const osm = await res.json();

// Unnamed nodes are useless as journal entries — you can't vote for "a cafe".
const found = osm.elements
  .filter((e) => e.tags?.name)
  .map((e) => {
    const t = e.tags;
    const plat = e.lat ?? e.center?.lat;
    const plon = e.lon ?? e.center?.lon;
    const address =
      [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"]]
        .filter(Boolean)
        .join(", ") || `${city}, ${state}`;
    return {
      name: t.name.trim(),
      slug: slugify(t.name),
      address,
      // Coordinate links, not place-id links: they resolve for everyone and
      // don't go stale when a listing is edited.
      mapsUrl: plat && plon ? `https://www.google.com/maps?q=${plat},${plon}` : null,
      amenity: t.amenity,
    };
  })
  .filter((p) => p.slug);

// Two OSM entries can share a slug; the DB's (city, slug) unique index would
// reject the second, so collapse them here rather than failing mid-insert.
const bySlug = new Map();
for (const p of found) if (!bySlug.has(p.slug)) bySlug.set(p.slug, p);
const candidates = [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));

console.log(`OSM returned ${osm.elements.length} elements, ${candidates.length} named and unique.`);

const sql = postgres(url, { max: 1 });
try {
  const [cityRow] = await sql`select id from cities where name = ${city} limit 1`;
  let cityId = cityRow?.id;

  if (!cityId) {
    console.log(`City "${city}" not in the catalog${apply ? " — creating it" : ""}.`);
    if (apply) {
      const [created] = await sql`
        insert into cities (name, slug, state)
        values (${city}, ${slugify(city)}, ${state})
        returning id`;
      cityId = created.id;
    }
  }

  const existing = cityId
    ? await sql`select slug from places where city_id = ${cityId}`
    : [];
  const have = new Set(existing.map((r) => r.slug));
  const toInsert = candidates.filter((p) => !have.has(p.slug));

  console.log(`\n${have.size} places already in ${city}; ${toInsert.length} new:\n`);
  for (const p of toInsert) {
    console.log(`  ${p.name}  [${p.amenity}]  ${p.mapsUrl ?? "no coords"}`);
  }

  if (!apply) {
    console.log("\nDry run — pass --apply to write these.");
    process.exit(0);
  }
  if (toInsert.length === 0) {
    console.log("\nNothing to insert.");
    process.exit(0);
  }

  const inserted = await sql`
    insert into places ${sql(
      toInsert.map((p) => ({
        name: p.name,
        slug: p.slug,
        address: p.address,
        city_id: cityId,
        maps_url: p.mapsUrl,
        image: null,
      })),
      "name",
      "slug",
      "address",
      "city_id",
      "maps_url",
      "image",
    )}
    on conflict do nothing
    returning name`;

  console.log(`\nInserted ${inserted.length} places into ${city}.`);
} finally {
  await sql.end();
}
