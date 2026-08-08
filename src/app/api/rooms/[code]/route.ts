import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { getRoomBoardData } from "@/app/rooms/board-data";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { deleteRoomCore } from "@/db/rooms";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const user = await getUser();

  const data = await getRoomBoardData(code, user);
  if (!data) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const user = await requireApiUser();
    const { code } = await params;
    const result = await deleteRoomCore({ userId: user.id, guestKey: null }, code);
    if (result.error) return NextResponse.json(result, { status: 403 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
