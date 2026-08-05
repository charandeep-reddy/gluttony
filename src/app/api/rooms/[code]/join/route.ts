import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { getRoomRow } from "@/app/rooms/actions";
import { addPollMember } from "@/db/rooms";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;

  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const room = await getRoomRow(code);
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }
  if (room.status !== "open") {
    return NextResponse.json({ error: "Room is closed." }, { status: 400 });
  }

  await addPollMember(room.id, user.id);
  return NextResponse.json({ ok: true });
}
