import { NextResponse } from "next/server";
import { search } from "@/db/search";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const term = (searchParams.get("q") ?? "").trim();
  const minRating = Math.max(0, Number(searchParams.get("minRating") ?? 0) || 0);

  const results = await search(term, minRating);
  return NextResponse.json(results);
}
