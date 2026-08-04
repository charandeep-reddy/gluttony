"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { isAdminEmail, requireProfile, requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { homeMeals } from "@/db/schema";
import { getMealById } from "@/db/meals";
import { uploadImage } from "@/lib/storage";
import { trackEvent } from "@/lib/events";
import { profileHref } from "@/lib/links";
import { parseMealSource } from "@/lib/meals";
import { parseVisibility } from "@/lib/visibility";

export type MealActionState = { error?: string; ok?: boolean };

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function optStr(formData: FormData, key: string): string | null {
  const v = str(formData, key);
  return v || null;
}

function rating(formData: FormData, key: string): number {
  const n = Number(str(formData, key));
  return Number.isFinite(n) ? Math.min(5, Math.max(0, Math.round(n))) : 0;
}

function file(formData: FormData, key: string): File | null {
  const f = formData.get(key);
  if (f instanceof File && f.size > 0) return f;
  return null;
}

function revalidateMealTags() {
  for (const tag of ["meals", "home"]) {
    revalidateTag(tag, "max");
  }
}

function parseMealInput(formData: FormData) {
  const dateRaw = str(formData, "date");
  if (!dateRaw) return { error: "Date is required." };

  const date = new Date(dateRaw);
  if (Number.isNaN(date.getTime())) return { error: "Invalid date." };

  const title = str(formData, "title");
  if (!title) return { error: "Give your meal a name." };

  const source = parseMealSource(str(formData, "source"));
  const sourceNoteRaw = optStr(formData, "sourceNote");

  return {
    date,
    title,
    source,
    sourceNote: source === "ordered" ? sourceNoteRaw : null,
    visibility: parseVisibility(str(formData, "visibility")),
    review: optStr(formData, "review"),
    rating: rating(formData, "rating"),
    image: file(formData, "image"),
  };
}

export async function createMeal(
  _prev: MealActionState,
  formData: FormData,
): Promise<MealActionState> {
  const { user, profile } = await requireProfile();
  const input = parseMealInput(formData);
  if ("error" in input) return { error: input.error };

  try {
    const image = input.image
      ? await uploadImage(input.image, `meals/${user.id}`)
      : null;

    const [meal] = await db
      .insert(homeMeals)
      .values({
        userId: user.id,
        date: input.date,
        title: input.title,
        source: input.source,
        sourceNote: input.sourceNote,
        visibility: input.visibility,
        review: input.review,
        rating: input.rating,
        image,
      })
      .returning();

    await trackEvent("meal_logged", {
      userId: user.id,
      properties: { mealId: meal.id, source: input.source, visibility: input.visibility },
    });

    revalidateMealTags();
    revalidatePath("/admin");
    revalidatePath(profileHref(profile.username));
    redirect(`/admin/meals?created=${meal.id}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to log meal." };
  }
}

export async function updateMeal(
  _prev: MealActionState,
  formData: FormData,
): Promise<MealActionState> {
  const user = await requireUser();

  const id = Number(str(formData, "id"));
  if (!Number.isInteger(id) || id <= 0) return { error: "Missing meal." };

  const existing = await getMealById(id);
  if (!existing) return { error: "Meal not found." };

  const admin = isAdminEmail(user.email);
  if (!admin && existing.userId !== user.id) {
    return { error: "You can only edit your own meals." };
  }

  const input = parseMealInput(formData);
  if ("error" in input) return { error: input.error };

  try {
    const uploaded = input.image
      ? await uploadImage(input.image, `meals/${existing.userId}`)
      : null;
    const image = uploaded ?? existing.image;

    await db
      .update(homeMeals)
      .set({
        date: input.date,
        title: input.title,
        source: input.source,
        sourceNote: input.sourceNote,
        visibility: input.visibility,
        review: input.review,
        rating: input.rating,
        image,
      })
      .where(eq(homeMeals.id, id));

    revalidateMealTags();
    revalidatePath("/admin");
    redirect(`/admin/meals?updated=${id}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "Failed to update meal." };
  }
}

export async function deleteMeal(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = Number(String(formData.get("id") ?? ""));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Missing meal.");

  const existing = await getMealById(id);
  if (!existing) return;

  const admin = isAdminEmail(user.email);
  if (!admin && existing.userId !== user.id) {
    throw new Error("You can only delete your own meals.");
  }

  await db.delete(homeMeals).where(eq(homeMeals.id, id));
  revalidateMealTags();
  revalidatePath("/admin");
  redirect("/admin/meals?deleted=1");
}
