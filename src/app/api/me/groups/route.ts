import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { createGroupCore, listMyGroupsCore } from "@/db/profile-actions";

export async function GET() {
  try {
    const { user } = await requireApiProfile();
    const groups = await listMyGroupsCore(user.id);
    return NextResponse.json({ groups });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, profile } = await requireApiProfile();
    const body = await req.json().catch(() => ({}) as { name?: string; members?: string });
    const result = await createGroupCore(
      user.id,
      profile.username,
      String(body.name ?? ""),
      String(body.members ?? ""),
    );
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
