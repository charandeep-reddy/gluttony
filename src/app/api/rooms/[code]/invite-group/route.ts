import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { inviteGroupCore } from "@/db/rooms";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireApiUser();
    const { code } = await params;
    const body = await req.json().catch(() => ({}) as { groupId?: number });

    const result = await inviteGroupCore(user.id, code, Number(body.groupId));
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
