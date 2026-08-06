import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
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
 * Resolve identity from the local JWT via `getClaims()` only.
 * No Auth-server `getUser()` round trip — missing/invalid claims → null
 * (middleware clears stale cookies when a session cookie is present).
 */
export async function resolveAuthIdentity(
  supabase: SupabaseClient,
): Promise<AuthIdentity | null> {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const sub = typeof claims?.sub === "string" ? claims.sub : null;
  if (!sub) return null;
  return { id: sub, email: emailFromUnknown(claims?.email) };
}

let bearerClient: SupabaseClient | undefined;

/** Stateless client (no cookies, no session persistence) — one per process, reused across requests. */
function getBearerClient(): SupabaseClient {
  if (!bearerClient) {
    bearerClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }
  return bearerClient;
}

/**
 * Verify a client-supplied bearer access token against the Supabase Auth
 * server (unlike `resolveAuthIdentity`, this is a real round trip — there's
 * no cookie-loaded session to read local claims from). Used for native/mobile
 * clients that call the API directly with the Supabase SDK's access token
 * instead of the cookie-based session the web app uses.
 */
export async function resolveBearerIdentity(
  authHeader: string | null,
): Promise<AuthIdentity | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;

  const { data, error } = await getBearerClient().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: emailFromUnknown(data.user.email) };
}
