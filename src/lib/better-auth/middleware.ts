import { NextResponse, type NextRequest } from "next/server";
import { GUEST_COOKIE, GUEST_COOKIE_OPTIONS, GUEST_HEADER, mintGuestToken, readGuestToken } from "@/lib/guest-session";
import { clearAuthCookies, hasAuthCookie, resolveAuthIdentity, resolveBearerIdentity } from "@/lib/better-auth/identity";

// Header names used to forward the identity middleware already verified
// down to Server Components, so they don't need a second auth check.
// Stripped from the inbound request first so a client can't spoof them.
// Shared with src/lib/auth.ts. (Names kept from the Supabase era — they're
// just internal constants now, renaming them everywhere is pure churn.)
export const USER_ID_HEADER = "x-supabase-user-id";
export const USER_EMAIL_HEADER = "x-supabase-user-email";
/** Hint that the user has a profiles row — redirect hint only, not auth. */
export const PROFILE_READY_COOKIE = "gluttony_profile";

export async function updateSession(request: NextRequest) {
  const hasSessionCookie = hasAuthCookie(request.cookies.getAll());
  const cookieIdentity = await resolveAuthIdentity(request.headers);
  // No cookie session (e.g. a native/mobile client calling /api/* directly
  // with a Better Auth JWT from /api/auth/token) — fall back to verifying an
  // Authorization: Bearer header via JWKS.
  const identity =
    cookieIdentity ?? (await resolveBearerIdentity(request.headers.get("authorization")));
  const userId = identity?.id ?? null;
  const userEmail = identity?.email;
  // Cookie present but the session lookup came back empty → stale/corrupt
  // session. Wipe so the next navigation is a clean login instead of a stuck
  // broken state. Based on the cookie identity specifically — a valid bearer
  // token shouldn't mask a genuinely stale/corrupt cookie that still needs wiping.
  const staleSession = hasSessionCookie && !cookieIdentity;

  const path = request.nextUrl.pathname;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  const isProfile = path === "/profile" || path.startsWith("/profile/") || path === "/me";
  const isOnboarding = path.startsWith("/onboarding");

  // `/rooms` and `/rooms/new` are deliberately absent: rooms are guest-open, so
  // anyone can browse the list they've voted in and host a room off their
  // `poll_voter` cookie. The pages resolve identity themselves.
  if ((isAdmin || isProfile || isOnboarding) && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const redirect = NextResponse.redirect(url);
    if (staleSession) clearAuthCookies(request, redirect);
    return redirect;
  }

  // Already has a profile — skip onboarding without touching Postgres.
  if (isOnboarding && userId && request.cookies.get(PROFILE_READY_COOKIE)?.value === "1") {
    const url = request.nextUrl.clone();
    url.pathname = "/rooms";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (path === "/login" && userId) {
    const url = request.nextUrl.clone();
    const next = request.nextUrl.searchParams.get("next");
    url.pathname = next?.startsWith("/") && !next.startsWith("//") ? next : "/rooms";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(USER_ID_HEADER);
  requestHeaders.delete(USER_EMAIL_HEADER);
  // Same anti-spoof rule for the guest hand-off header: only this proxy sets it.
  requestHeaders.delete(GUEST_HEADER);
  if (userId) {
    requestHeaders.set(USER_ID_HEADER, userId);
    if (userEmail) requestHeaders.set(USER_EMAIL_HEADER, userEmail);
  }

  // Rooms are guest-open: give a visitor with no valid session one now, so the
  // page render already knows who they are (a render can't set cookies itself).
  let mintedGuest: string | null = null;
  const isRooms = path === "/rooms" || path.startsWith("/rooms/") || path.startsWith("/api/rooms/");
  if (isRooms && !userId && !readGuestToken(request.cookies.get(GUEST_COOKIE)?.value)) {
    mintedGuest = mintGuestToken();
    requestHeaders.set(GUEST_HEADER, mintedGuest);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (mintedGuest) response.cookies.set(GUEST_COOKIE, mintedGuest, GUEST_COOKIE_OPTIONS);
  if (staleSession) clearAuthCookies(request, response);
  return response;
}
