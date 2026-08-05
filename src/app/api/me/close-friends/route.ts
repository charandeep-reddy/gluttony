import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { addCloseFriendCore, removeCloseFriendCore, listCloseFriends } from "@/db/profile-actions";

export async function GET() {
  try {
    const { user } = await requireApiProfile();
    const friends = await listCloseFriends(user.id);
    return NextResponse.json({ closeFriends: friends });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, profile } = await requireApiProfile();
    const body = await req.json().catch(() => ({}) as { username?: string });
    const result = await addCloseFriendCore(user.id, profile.username, String(body.username ?? ""));
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user, profile } = await requireApiProfile();
    const body = await req.json().catch(() => ({}) as { username?: string });
    const result = await removeCloseFriendCore(
      user.id,
      profile.username,
      String(body.username ?? ""),
    );
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
