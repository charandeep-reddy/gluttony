import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { followUserCore, unfollowUserCore } from "@/db/social";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { username } = await params;
    const result = await followUserCore(user.id, profile.username, username);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { username } = await params;
    const result = await unfollowUserCore(user.id, profile.username, username);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
