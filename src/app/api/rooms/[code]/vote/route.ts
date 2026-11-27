import { NextResponse } from "next/server";
import { getRoomRow } from "@/db/room-board";
import { castVoteCore } from "@/db/rooms";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;

  const room = await getRoomRow(code);
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Identity comes from the session (cookie / bearer), never from the body.
  const { optionId, clear } = (body ?? {}) as { optionId?: unknown; clear?: unknown };

  const result = await castVoteCore({
    roomId: room.id,
    optionId: Number(optionId),
    clear: clear === true,
    ip: getClientIp(req.headers),
  });

  if (result.error) {
    return NextResponse.json(result, { status: result.code === "rate_limited" ? 429 : 400 });
  }
  return NextResponse.json(result);
}
