import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { getPlacesForPicker } from "@/db/queries";

export async function GET() {
  try {
    await requireApiUser();
    const places = await getPlacesForPicker();
    return NextResponse.json({ places });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
