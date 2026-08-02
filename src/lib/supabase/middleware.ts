import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Header names used to forward the identity middleware already validated
// down to Server Components, so they don't need a second
// `supabase.auth.getUser()` network round-trip. Stripped from the inbound
// request first so a client can't spoof them. Shared with src/lib/auth.ts.
export const USER_ID_HEADER = "x-supabase-user-id";
export const USER_EMAIL_HEADER = "x-supabase-user-email";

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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  const isRoomsList = path === "/rooms" || path === "/rooms/new" || path.startsWith("/rooms/new/");
  const isProfile = path === "/profile" || path.startsWith("/profile/");
  const isOnboarding = path.startsWith("/onboarding");

  if ((isAdmin || isRoomsList || isProfile || isOnboarding) && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const redirect = NextResponse.redirect(url);
    cookiesToApply.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
    return redirect;
  }

  if (path === "/login" && user) {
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
  if (user) {
    requestHeaders.set(USER_ID_HEADER, user.id);
    if (user.email) requestHeaders.set(USER_EMAIL_HEADER, user.email);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  cookiesToApply.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  return response;
}
