import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { listMyRooms } from "@/app/rooms/actions";
import { createRoomCore } from "@/db/rooms";

export async function GET() {
  try {
    await requireApiProfile();
    const rooms = await listMyRooms();
    return NextResponse.json({ rooms });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

type CreateRoomBody = {
  title?: string;
  placeIds?: number[];
  /** Free-text choices, for rooms that aren't about journal places. */
  labels?: string[];
  invites?: string;
  groupIds?: number[];
  inviteCloseFriends?: boolean;
  showVoters?: boolean;
};

export async function POST(req: Request) {
  try {
    const { user, profile } = await requireApiProfile();
    const body: CreateRoomBody = await req.json().catch(() => ({}));

    const placeIds = Array.isArray(body.placeIds)
      ? body.placeIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    const groupIds = Array.isArray(body.groupIds)
      ? body.groupIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    const labels = Array.isArray(body.labels) ? body.labels.map(String) : [];

    const result = await createRoomCore({
      host: { userId: user.id, guestKey: null },
      username: profile.username,
      title: String(body.title ?? ""),
      options: [
        ...placeIds.map((placeId) => ({ placeId })),
        ...labels.map((label) => ({ label })),
      ],
      inviteUsernamesRaw: String(body.invites ?? ""),
      groupIds,
      inviteCloseFriends: body.inviteCloseFriends === true,
      showVoters: body.showVoters === true,
    });

    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
