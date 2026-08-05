import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { inviteCloseFriendsCore } from "@/db/rooms";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireApiUser();
    const { code } = await params;
    const result = await inviteCloseFriendsCore(user.id, code);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
