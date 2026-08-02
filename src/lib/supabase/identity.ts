import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";

export type AuthIdentity = { id: string; email?: string };

function emailFromUnknown(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** True when the request likely has a Supabase session cookie. */
export function hasSupabaseAuthCookie(cookies: { name: string }[]): boolean {
  return cookies.some((c) => isSupabaseAuthCookieName(c.name));
}

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.includes("-auth-token");
}

/**
 * Wipe stale/corrupt Supabase auth cookies from the response so the browser
 * stops sending them. Users shouldn't need to clear site data by hand.
 */
export function clearSupabaseAuthCookies(
  request: NextRequest,
  response: NextResponse,
) {
  for (const { name } of request.cookies.getAll()) {
    if (!isSupabaseAuthCookieName(name)) continue;
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
}

/**
 * Prefer local/JWKS `getClaims()`; if that fails or returns empty while a
 * session cookie exists, fall back to Auth-server `getUser()`.
 */
export async function resolveAuthIdentity(
  supabase: SupabaseClient,
  opts?: { hasSessionCookie?: boolean },
): Promise<AuthIdentity | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const sub = typeof claims?.sub === "string" ? claims.sub : null;

  if (sub) {
    return { id: sub, email: emailFromUnknown(claims?.email) };
  }

  const shouldFallback = Boolean(error) || opts?.hasSessionCookie === true;
  if (!shouldFallback) return null;

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return null;
  return { id: user.id, email: emailFromUnknown(user.email) };
}
