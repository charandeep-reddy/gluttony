"use server";

import { search } from "@/db/search";

export async function searchAction(term: string, minRating = 0) {
  return search(term.trim(), Math.max(0, minRating));
}
