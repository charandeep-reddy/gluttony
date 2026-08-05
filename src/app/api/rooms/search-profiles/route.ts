import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { searchProfiles } from "@/app/rooms/actions";

export async function GET(req: Request) {
  try {
    await requireApiUser();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? "";
    const exclude = (searchParams.get("exclude") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const results = await searchProfiles(q, exclude);
    return NextResponse.json({ results });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
