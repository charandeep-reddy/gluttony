import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getUser, getProfile, clearProfileReadyCookie } from "@/lib/auth";
import { apiErrorResponse, requireApiProfile } from "@/lib/api";
import { updateProfileCore, deleteMyAccountCore } from "@/db/profile-actions";
import { auth } from "@/lib/better-auth/server";

/** Bootstrap endpoint: who is the caller, and do they have a profile yet? */
export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ user: null, profile: null }, { status: 401 });
  }
  const profile = await getProfile(user.id);
  return NextResponse.json({ user, profile });
}

export async function PATCH(req: Request) {
  try {
    const { user, profile } = await requireApiProfile();
    const body = await req.json().catch(() => ({}) as Record<string, unknown>);

    const result = await updateProfileCore(
      user.id,
      profile.username,
      String(body.username ?? ""),
      String(body.displayName ?? ""),
    );
    if (result.error || result.fieldErrors) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user } = await requireApiProfile();
    const body = await req.json().catch(() => ({}) as { confirm?: string });
    if (String(body.confirm ?? "").trim().toLowerCase() !== "delete") {
      return NextResponse.json(
        { error: 'Send { "confirm": "delete" } to confirm account deletion.' },
        { status: 400 },
      );
    }

    // Sign out first, while the session still exists to invalidate — the
    // account delete below removes the Better Auth user (and its session rows)
    // directly, so a signOut() call after that would have nothing left to act on.
    await auth.api.signOut({ headers: await headers() });
    await deleteMyAccountCore(user.id);
    await clearProfileReadyCookie();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
