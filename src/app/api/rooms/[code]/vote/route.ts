import { NextResponse } from "next/server";
import { getRoomRow } from "@/app/rooms/actions";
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

  const { optionId, clear, voterKey } = (body ?? {}) as {
    optionId?: unknown;
    clear?: unknown;
    voterKey?: unknown;
  };

  const result = await castVoteCore({
    roomId: room.id,
    optionId: Number(optionId),
    clear: clear === true,
    preferredGuestKey:
      typeof voterKey === "string" && voterKey.trim() ? voterKey.trim() : null,
    ip: getClientIp(req.headers),
  });

  if (result.error) {
    return NextResponse.json(result, { status: result.code === "rate_limited" ? 429 : 400 });
  }
  return NextResponse.json(result);
}
