import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { closeRoomCore } from "@/db/rooms";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireApiUser();
    const { code } = await params;
    // API clients always carry a real session, so the host is never a guest here.
    const result = await closeRoomCore({ userId: user.id, guestKey: null }, code);
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
