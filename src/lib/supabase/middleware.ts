import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  clearSupabaseAuthCookies,
  hasSupabaseAuthCookie,
  resolveAuthIdentity,
  resolveBearerIdentity,
} from "@/lib/supabase/identity";

// Header names used to forward the identity middleware already verified
// down to Server Components, so they don't need a second auth check.
// Stripped from the inbound request first so a client can't spoof them.
// Shared with src/lib/auth.ts.
export const USER_ID_HEADER = "x-supabase-user-id";
export const USER_EMAIL_HEADER = "x-supabase-user-email";
/** Hint that the user has a profiles row — redirect hint only, not auth. */
export const PROFILE_READY_COOKIE = "gluttony_profile";

export async function updateSession(request: NextRequest) {
  let cookiesToApply: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToApply = cookiesToSet;
        },
      },
    },
  );

  const hasSessionCookie = hasSupabaseAuthCookie(request.cookies.getAll());
  const cookieIdentity = await resolveAuthIdentity(supabase);
  // No cookie session (e.g. a native/mobile client calling /api/* directly
  // with the Supabase SDK's access token) — fall back to verifying an
  // Authorization: Bearer header against the Auth server.
  const identity =
    cookieIdentity ?? (await resolveBearerIdentity(request.headers.get("authorization")));
  const userId = identity?.id ?? null;
  const userEmail = identity?.email;
  // Cookie present but Auth rejects it → stale/corrupt session. Wipe so the
  // next navigation is a clean login instead of a stuck broken state.
  // Based on the cookie identity specifically — a valid bearer token
  // shouldn't mask a genuinely stale/corrupt cookie that still needs wiping.
  const staleSession = hasSessionCookie && !cookieIdentity;

  const path = request.nextUrl.pathname;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  const isRoomsList = path === "/rooms" || path === "/rooms/new" || path.startsWith("/rooms/new/");
  const isProfile = path === "/profile" || path.startsWith("/profile/");
  const isOnboarding = path.startsWith("/onboarding");

  if ((isAdmin || isRoomsList || isProfile || isOnboarding) && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const redirect = NextResponse.redirect(url);
    cookiesToApply.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
    if (staleSession) clearSupabaseAuthCookies(request, redirect);
    return redirect;
  }

  // Already has a profile — skip onboarding without touching Postgres.
  if (isOnboarding && userId && request.cookies.get(PROFILE_READY_COOKIE)?.value === "1") {
    const url = request.nextUrl.clone();
    url.pathname = "/rooms";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    cookiesToApply.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
    return redirect;
  }

  if (path === "/login" && userId) {
    const url = request.nextUrl.clone();
    const next = request.nextUrl.searchParams.get("next");
    url.pathname = next?.startsWith("/") ? next : "/rooms";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    cookiesToApply.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(USER_ID_HEADER);
  requestHeaders.delete(USER_EMAIL_HEADER);
  if (userId) {
    requestHeaders.set(USER_ID_HEADER, userId);
    if (userEmail) requestHeaders.set(USER_EMAIL_HEADER, userEmail);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  cookiesToApply.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  if (staleSession) clearSupabaseAuthCookies(request, response);
  return response;
}
