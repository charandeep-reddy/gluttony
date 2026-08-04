"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidateTag } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { getProfile, isAdminEmail, requireAdminEmail, requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { itemHref, placeHref, slugify, visitHref } from "@/lib/links";
import { parseMapsUrl } from "@/lib/maps";
import { uploadImage } from "@/lib/storage";
import { trackEvent } from "@/lib/events";
import { parseVisibility, type VisitVisibility } from "@/lib/visibility";

export type ActionState = { error?: string; ok?: boolean };

function revalidateCatalog(...tags: string[]) {
  for (const tag of [...tags, "search"]) {
    revalidateTag(tag, "max");
  }
}

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function optStr(formData: FormData, key: string): string | null {
  const v = str(formData, key);
  return v || null;
}

function int(formData: FormData, key: string): number | null {
  const raw = str(formData, key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function rating(formData: FormData, key: string): number {
  const n = int(formData, key) ?? 0;
  return Math.min(5, Math.max(0, Math.round(n)));
}

function file(formData: FormData, key: string): File | null {
  const f = formData.get(key);
  if (f instanceof File && f.size > 0) return f;
  return null;
}

async function uniquePlaceSlug(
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

async function uniqueCitySlug(name: string, excludeId?: number): Promise<string> {
  const base = slugify(name);
  if (!base) throw new Error("Could not build a slug from that name.");
  let slug = base;
  let i = 2;
  for (;;) {
    const [existing] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(and(eq(cities.slug, slug), excludeId != null ? ne(cities.id, excludeId) : undefined))
      .limit(1);
    if (!existing) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

export async function createCity(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();

  const name = str(formData, "name");
  const state = optStr(formData, "state");
  if (!name) return { error: "City name is required." };

  const slug = slugify(name);
  if (!slug) return { error: "Could not build a slug from that name." };

  try {
    await db.insert(cities).values({ name, slug, state });
  } catch {
    return { error: "City already exists (name or slug taken)." };
  }

  revalidateCatalog("cities", "home", "places");
  redirect("/admin?created=city");
}

export async function createPlace(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();

  const cityId = int(formData, "cityId");
  const name = str(formData, "name");
  const address = str(formData, "address");
  const mapsUrl = parseMapsUrl(str(formData, "mapsUrl"));

  if (!cityId) return { error: "Pick a city." };
  if (!name) return { error: "Place name is required." };
  if (!address) return { error: "Address is required." };
  if (!mapsUrl) return { error: "Paste a valid Google Maps link." };

  const [city] = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
  if (!city) return { error: "City not found." };

  try {
    const slug = await uniquePlaceSlug(cityId, name);
    const image = await uploadImage(file(formData, "image"), `places/${slug}`);

    const [place] = await db
      .insert(places)
      .values({
        name,
        slug,
        address,
        cityId,
        mapsUrl,
        image,
      })
      .returning();

    revalidateCatalog("places", "cities", "home", `city:${cityId}`, `place:${place.id}`);
    redirect(`/admin?created=place&id=${place.id}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to create place." };
  }
}

async function resolveVisitVisibility(
  userId: string,
  formData: FormData,
): Promise<{ visibility: VisitVisibility; error?: string }> {
  const visibility = parseVisibility(str(formData, "visibility"));
  if (visibility === "private") {
    const profile = await getProfile(userId);
    if (!profile?.isPro) {
      return {
        visibility: "public",
        error: "Private visits are a Pro feature. Use Public or Circle, or ask for Pro access.",
      };
    }
  }
  return { visibility };
}

export async function createVisit(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const placeId = int(formData, "placeId");
  const dateRaw = str(formData, "date");
  const review = optStr(formData, "review");
  const r = rating(formData, "rating");
  const vis = await resolveVisitVisibility(user.id, formData);
  if (vis.error) return { error: vis.error };

  if (!placeId) return { error: "Pick a place." };
  if (!dateRaw) return { error: "Date is required." };

  const date = new Date(dateRaw);
  if (Number.isNaN(date.getTime())) return { error: "Invalid date." };

  const [place] = await db.select().from(places).where(eq(places.id, placeId)).limit(1);
  if (!place) return { error: "Place not found." };

  const [visit] = await db
    .insert(visits)
    .values({
      placeId,
      date,
      review,
      rating: r,
      userId: user.id,
      visibility: vis.visibility,
    })
    .returning();

  await trackEvent("visit_logged", {
    userId: user.id,
    properties: { visitId: visit.id, placeId, visibility: vis.visibility },
  });

  revalidateCatalog("visits", "places", "home", `place:${placeId}`, `city:${place.cityId}`);
  redirect(`/admin?created=visit&id=${visit.id}`);
}

export async function createItem(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const visitId = int(formData, "visitId");
  const name = str(formData, "name");
  const review = optStr(formData, "review");
  const r = rating(formData, "rating");
  const priceRaw = optStr(formData, "price");
  const price = priceRaw != null ? Number(priceRaw) : null;

  if (!visitId) return { error: "Pick a visit." };
  if (!name) return { error: "Dish name is required." };
  if (priceRaw != null && (!Number.isFinite(price) || (price as number) < 0)) {
    return { error: "Price must be a non-negative number." };
  }

  const [visit] = await db.select().from(visits).where(eq(visits.id, visitId)).limit(1);
  if (!visit) return { error: "Visit not found." };

  const admin = isAdminEmail(user.email);
  if (!admin && visit.userId !== user.id) {
    return { error: "You can only add dishes to your own visits." };
  }

  try {
    const image = await uploadImage(file(formData, "image"), `items/${visitId}`);
    const [item] = await db
      .insert(items)
      .values({
        visitId,
        name,
        review,
        rating: r,
        price: price != null && Number.isFinite(price) ? Math.round(price) : null,
        image,
      })
      .returning();

    revalidateCatalog("items", "visits", "places", "home", `place:${visit.placeId}`);
    redirect(`/admin?created=item&id=${item.id}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to create dish." };
  }
}

type ParsedItem = {
  name: string;
  price: number | null;
  review: string | null;
  rating: number;
  image: File | null;
};

function parseItems(formData: FormData): ParsedItem[] {
  const count = int(formData, "itemCount") ?? 0;
  const out: ParsedItem[] = [];
  for (let i = 0; i < count; i++) {
    const name = str(formData, `item_${i}_name`);
    if (!name) continue;
    const priceRaw = optStr(formData, `item_${i}_price`);
    const price = priceRaw != null ? Number(priceRaw) : null;
    out.push({
      name,
      price: price != null && Number.isFinite(price) ? Math.round(price) : null,
      review: optStr(formData, `item_${i}_review`),
      rating: rating(formData, `item_${i}_rating`),
      image: file(formData, `item_${i}_image`),
    });
  }
  return out;
}

export async function createVisitWithItems(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const mode = str(formData, "placeMode") || "existing";
  let placeId = int(formData, "placeId");
  const vis = await resolveVisitVisibility(user.id, formData);
  if (vis.error) return { error: vis.error };

  try {
    if (mode === "new") {
      const cityId = int(formData, "cityId");
      const name = str(formData, "placeName");
      const address = str(formData, "address");
      const mapsUrl = parseMapsUrl(str(formData, "mapsUrl"));

      if (!cityId) return { error: "Pick a city for the new place." };
      if (!name) return { error: "Place name is required." };
      if (!address) return { error: "Address is required." };
      if (!mapsUrl) return { error: "Paste a valid Google Maps link." };

      const slug = await uniquePlaceSlug(cityId, name);
      const image = await uploadImage(file(formData, "placeImage"), `places/${slug}`);
      const [place] = await db
        .insert(places)
        .values({ name, slug, address, cityId, mapsUrl, image })
        .returning();
      placeId = place.id;
    }

    if (!placeId) return { error: "Pick or create a place." };

    const dateRaw = str(formData, "date");
    if (!dateRaw) return { error: "Date is required." };
    const date = new Date(dateRaw);
    if (Number.isNaN(date.getTime())) return { error: "Invalid date." };

    const [placeRow] = await db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(places.id, placeId))
      .limit(1);

    if (!placeRow) return { error: "Place not found." };

    const [visit] = await db
      .insert(visits)
      .values({
        placeId,
        date,
        review: optStr(formData, "review"),
        rating: rating(formData, "rating"),
        userId: user.id,
        visibility: vis.visibility,
      })
      .returning();

    const dishList = parseItems(formData);
    await Promise.all(
      dishList.map(async (dish) => {
        const image = await uploadImage(dish.image, `items/${visit.id}`);
        await db.insert(items).values({
          visitId: visit.id,
          name: dish.name,
          price: dish.price,
          review: dish.review,
          rating: dish.rating,
          image,
        });
      }),
    );

    await trackEvent("visit_logged", {
      userId: user.id,
      properties: {
        visitId: visit.id,
        placeId,
        visibility: vis.visibility,
        dishes: dishList.length,
      },
    });

    revalidateCatalog(
      "home",
      "cities",
      "places",
      "visits",
      "items",
      `place:${placeId}`,
      `city:${placeRow.city.id}`,
    );
    redirect(visitHref(placeRow.city.slug, placeRow.place.slug, visit.id));
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to log visit." };
  }
}

export async function deleteCity(formData: FormData): Promise<void> {
  await requireAdminEmail();
  const id = int(formData, "id");
  if (!id) throw new Error("Missing id.");
  await db.delete(cities).where(eq(cities.id, id));
  revalidateCatalog("cities", "places", "home", `city:${id}`);
  redirect("/admin?deleted=city");
}

export async function deletePlace(formData: FormData): Promise<void> {
  await requireAdminEmail();
  const id = int(formData, "id");
  if (!id) throw new Error("Missing id.");
  const [place] = await db.select().from(places).where(eq(places.id, id)).limit(1);
  await db.delete(places).where(eq(places.id, id));
  revalidateCatalog(
    "places",
    "cities",
    "visits",
    "items",
    "home",
    `place:${id}`,
    ...(place ? [`city:${place.cityId}`] : []),
  );
  redirect("/admin?deleted=place");
}

export async function deleteVisit(formData: FormData): Promise<void> {
  await requireAdminEmail();
  const id = int(formData, "id");
  if (!id) throw new Error("Missing id.");
  const [visit] = await db.select().from(visits).where(eq(visits.id, id)).limit(1);
  await db.delete(visits).where(eq(visits.id, id));
  revalidateCatalog(
    "visits",
    "items",
    "places",
    "home",
    ...(visit ? [`place:${visit.placeId}`] : []),
  );
  redirect("/admin?deleted=visit");
}

export async function deleteItem(formData: FormData): Promise<void> {
  await requireAdminEmail();
  const id = int(formData, "id");
  if (!id) throw new Error("Missing id.");
  const [item] = await db
    .select({ placeId: visits.placeId })
    .from(items)
    .innerJoin(visits, eq(items.visitId, visits.id))
    .where(eq(items.id, id))
    .limit(1);
  await db.delete(items).where(eq(items.id, id));
  revalidateCatalog(
    "items",
    "visits",
    "places",
    "home",
    ...(item ? [`place:${item.placeId}`] : []),
  );
  redirect("/admin?deleted=item");
}

export async function updateCity(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdminEmail();

  const id = int(formData, "id");
  const name = str(formData, "name");
  const state = optStr(formData, "state");
  if (!id) return { error: "Missing city." };
  if (!name) return { error: "City name is required." };

  try {
    const slug = await uniqueCitySlug(name, id);
    const [city] = await db
      .update(cities)
      .set({ name, slug, state })
      .where(eq(cities.id, id))
      .returning();
    if (!city) return { error: "City not found." };

    revalidateCatalog("cities", "places", "home", `city:${id}`);
    redirect(`/${city.slug}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to update city." };
  }
}

export async function updatePlace(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdminEmail();

  const id = int(formData, "id");
  const cityId = int(formData, "cityId");
  const name = str(formData, "name");
  const address = str(formData, "address");
  const mapsUrl = parseMapsUrl(str(formData, "mapsUrl"));

  if (!id) return { error: "Missing place." };
  if (!cityId) return { error: "Pick a city." };
  if (!name) return { error: "Place name is required." };
  if (!address) return { error: "Address is required." };
  if (!mapsUrl) return { error: "Paste a valid Google Maps link." };

  try {
    const [existing] = await db.select().from(places).where(eq(places.id, id)).limit(1);
    if (!existing) return { error: "Place not found." };

    const [city] = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
    if (!city) return { error: "City not found." };

    const slug = await uniquePlaceSlug(cityId, name, id);
    const uploaded = await uploadImage(file(formData, "image"), `places/${slug}`);
    const image = uploaded ?? existing.image;

    const [place] = await db
      .update(places)
      .set({ name, slug, address, cityId, mapsUrl, image })
      .where(eq(places.id, id))
      .returning();

    const tags = [
      "places",
      "cities",
      "home",
      `place:${id}`,
      `city:${cityId}`,
      ...(existing.cityId !== cityId ? [`city:${existing.cityId}`] : []),
    ];
    revalidateCatalog(...tags);
    redirect(placeHref(city.slug, place.slug));
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to update place." };
  }
}

export async function updateVisit(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const id = int(formData, "id");
  const placeId = int(formData, "placeId");
  const dateRaw = str(formData, "date");
  const review = optStr(formData, "review");
  const r = rating(formData, "rating");

  if (!id) return { error: "Missing visit." };
  if (!placeId) return { error: "Pick a place." };
  if (!dateRaw) return { error: "Date is required." };

  const date = new Date(dateRaw);
  if (Number.isNaN(date.getTime())) return { error: "Invalid date." };

  try {
    const [existing] = await db.select().from(visits).where(eq(visits.id, id)).limit(1);
    if (!existing) return { error: "Visit not found." };

    const admin = isAdminEmail(user.email);
    if (!admin && existing.userId !== user.id) {
      return { error: "You can only edit your own visits." };
    }

    const vis = await resolveVisitVisibility(user.id, formData);
    if (vis.error) return { error: vis.error };

    const [placeRow] = await db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(places.id, placeId))
      .limit(1);
    if (!placeRow) return { error: "Place not found." };

    await db
      .update(visits)
      .set({ placeId, date, review, rating: r, visibility: vis.visibility })
      .where(eq(visits.id, id));

    revalidateCatalog(
      "visits",
      "items",
      "places",
      "home",
      `place:${placeId}`,
      `city:${placeRow.city.id}`,
      ...(existing.placeId !== placeId ? [`place:${existing.placeId}`] : []),
    );
    redirect(visitHref(placeRow.city.slug, placeRow.place.slug, id));
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to update visit." };
  }
}

export async function updateItem(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdminEmail();

  const id = int(formData, "id");
  const visitId = int(formData, "visitId");
  const name = str(formData, "name");
  const review = optStr(formData, "review");
  const r = rating(formData, "rating");
  const priceRaw = optStr(formData, "price");
  const price = priceRaw != null ? Number(priceRaw) : null;

  if (!id) return { error: "Missing dish." };
  if (!visitId) return { error: "Pick a visit." };
  if (!name) return { error: "Dish name is required." };
  if (priceRaw != null && (!Number.isFinite(price) || (price as number) < 0)) {
    return { error: "Price must be a non-negative number." };
  }

  try {
    const [existing] = await db.select().from(items).where(eq(items.id, id)).limit(1);
    if (!existing) return { error: "Dish not found." };

    const [visitRow] = await db
      .select({ visit: visits, place: places, city: cities })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(visits.id, visitId))
      .limit(1);
    if (!visitRow) return { error: "Visit not found." };

    const uploaded = await uploadImage(file(formData, "image"), `items/${visitId}`);
    const image = uploaded ?? existing.image;

    await db
      .update(items)
      .set({
        visitId,
        name,
        review,
        rating: r,
        price: price != null && Number.isFinite(price) ? Math.round(price) : null,
        image,
      })
      .where(eq(items.id, id));

    const tags = [
      "items",
      "visits",
      "places",
      "home",
      `place:${visitRow.place.id}`,
    ];
    if (existing.visitId !== visitId) {
      const [oldVisit] = await db
        .select({ placeId: visits.placeId })
        .from(visits)
        .where(eq(visits.id, existing.visitId))
        .limit(1);
      if (oldVisit && oldVisit.placeId !== visitRow.place.id) {
        tags.push(`place:${oldVisit.placeId}`);
      }
    }
    revalidateCatalog(...tags);
    redirect(itemHref(visitRow.city.slug, visitRow.place.slug, visitId, id));
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to update dish." };
  }
}
