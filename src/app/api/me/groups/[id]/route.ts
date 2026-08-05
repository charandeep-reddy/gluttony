import { NextResponse } from "next/server";
import { requireApiProfile, apiErrorResponse } from "@/lib/api";
import { deleteGroupCore, updateGroupCore } from "@/db/profile-actions";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user, profile } = await requireApiProfile();
    const { id } = await params;
    const body = await req.json().catch(() => ({}) as { name?: string; members?: string });

    const result = await updateGroupCore(
      user.id,
      profile.username,
      Number(id),
      String(body.name ?? ""),
      String(body.members ?? ""),
    );
    if (result.error) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireApiProfile();
    const { id } = await params;
    await deleteGroupCore(user.id, Number(id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
