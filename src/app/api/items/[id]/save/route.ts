import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { saveItemCore, unsaveItemCore } from "@/db/saved-items";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { id } = await params;
    const itemId = Number(id);
    const body = await req
      .json()
      .catch(() => ({}) as { visibility?: string });

    const result = await saveItemCore(
      user.id,
      profile.username,
      itemId,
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
    const itemId = Number(id);

    const result = await unsaveItemCore(user.id, profile.username, itemId);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
