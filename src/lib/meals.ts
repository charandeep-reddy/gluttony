export const MEAL_SOURCES = ["cooked", "ordered"] as const;
export type MealSource = (typeof MEAL_SOURCES)[number];

export function isMealSource(value: string): value is MealSource {
  return (MEAL_SOURCES as readonly string[]).includes(value);
}

export function parseMealSource(raw: string | null | undefined): MealSource {
  const v = (raw ?? "cooked").trim().toLowerCase();
  return isMealSource(v) ? v : "cooked";
}

export function mealSourceLabel(source: string): string {
  return source === "ordered" ? "Ordered" : "Cooked";
}
