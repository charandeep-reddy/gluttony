import { revalidateTag } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { slugify } from "@/lib/links";
import { parseMapsUrl } from "@/lib/maps";
import { uploadImage } from "@/lib/storage";

export type CreatePlaceFields = {
  cityId: number;
  name: string;
  address: string;
  mapsUrlRaw: string;
  image?: File | null;
};

export type CreatePlaceResult =
  | {
      ok: true;
      place: {
        id: number;
        name: string;
        slug: string;
        cityId: number;
        address: string;
        mapsUrl: string | null;
      };
      cityName: string;
    }
  | { ok: false; error: string };

function revalidatePlaceTags(cityId: number, placeId: number) {
  for (const tag of [
    "places",
    "cities",
    "home",
    "search",
    `city:${cityId}`,
    `place:${placeId}`,
  ]) {
    revalidateTag(tag, "max");
  }
}

export async function uniquePlaceSlug(
  cityId: number,
  name: string,
  excludeId?: number,
): Promise<string> {
  const base = slugify(name) || "place";
  let slug = base;
  let i = 2;
  for (;;) {
    const [existing] = await db
      .select({ id: places.id })
      .from(places)
      .where(
        and(
          eq(places.cityId, cityId),
          eq(places.slug, slug),
          excludeId != null ? ne(places.id, excludeId) : undefined,
        ),
      )
      .limit(1);
    if (!existing) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

/** Shared place insert used by desk and room create. Does not redirect. */
export async function createPlaceCore(
  fields: CreatePlaceFields,
): Promise<CreatePlaceResult> {
  const name = fields.name.trim();
  const address = fields.address.trim();
  const mapsUrl = parseMapsUrl(fields.mapsUrlRaw);

  if (!fields.cityId) return { ok: false, error: "Pick a city." };
  if (!name) return { ok: false, error: "Place name is required." };
  if (!address) return { ok: false, error: "Address is required." };
  if (!mapsUrl) return { ok: false, error: "Paste a valid Google Maps link." };

  const [city] = await db
    .select()
    .from(cities)
    .where(eq(cities.id, fields.cityId))
    .limit(1);
  if (!city) return { ok: false, error: "City not found." };

  try {
    const slug = await uniquePlaceSlug(fields.cityId, name);
    const image = fields.image
      ? await uploadImage(fields.image, `places/${slug}`)
      : null;

    const [place] = await db
      .insert(places)
      .values({
        name,
        slug,
        address,
        cityId: fields.cityId,
        mapsUrl,
        image,
      })
      .returning();

    revalidatePlaceTags(fields.cityId, place.id);

    return {
      ok: true,
      place: {
        id: place.id,
        name: place.name,
        slug: place.slug,
        cityId: place.cityId,
        address: place.address,
        mapsUrl: place.mapsUrl,
      },
      cityName: city.name,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to create place.",
    };
  }
}
