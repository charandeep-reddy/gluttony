import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { requireApiUser, apiErrorResponse } from "@/lib/api";
import { claimUsernameCore } from "@/db/profile-actions";

/** Claim a username / create the profile row after Supabase sign-up. */
export async function POST(req: Request) {
  try {
    const user = await requireApiUser();

    const existing = await getProfile(user.id);
    if (existing) {
      return NextResponse.json({ ok: true, profile: existing });
    }

    const body = await req.json().catch(() => ({}) as Record<string, unknown>);
    const result = await claimUsernameCore(
      user.id,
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
