import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { inviteByUsernameCore } from "@/db/rooms";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { code } = await params;
    const body = await req.json().catch(() => ({}) as { username?: string });

    const result = await inviteByUsernameCore(
      user.id,
      profile.username,
      code,
      String(body.username ?? ""),
    );
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
