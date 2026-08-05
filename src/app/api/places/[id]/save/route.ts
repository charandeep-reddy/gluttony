import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { savePlaceCore, unsavePlaceCore } from "@/db/saved-places";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { id } = await params;
    const placeId = Number(id);
    const body = await req.json().catch(() => ({}) as { visibility?: string });

    const result = await savePlaceCore(
      user.id,
      profile.username,
      placeId,
      body.visibility ?? "public",
    );
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { id } = await params;
    const placeId = Number(id);

    const result = await unsavePlaceCore(user.id, profile.username, placeId);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
