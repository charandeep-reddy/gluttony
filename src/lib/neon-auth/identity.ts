import { createRemoteJWKSet, jwtVerify } from "jose";
import type { NextRequest, NextResponse } from "next/server";

export type AuthIdentity = { id: string; email?: string };

function emailFromUnknown(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

// Real cookie observed from Neon Auth: `__Secure-neon-auth.session_token`
// (non-`__Secure-` prefix over plain http in local dev). Substring match
// mirrors the old Supabase `-auth-token` detection.
export function isAuthCookieName(name: string): boolean {
  return name.includes("neon-auth.session_token");
}

export function hasAuthCookie(cookies: { name: string }[]): boolean {
  return cookies.some((c) => isAuthCookieName(c.name));
}

/**
 * Wipe stale/corrupt auth cookies from the response so the browser stops
 * sending them. Users shouldn't need to clear site data by hand.
 */
export function clearAuthCookies(request: NextRequest, response: NextResponse) {
  for (const { name } of request.cookies.getAll()) {
    if (!isAuthCookieName(name)) continue;
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
}

/**
 * Resolve identity from the session cookie via a direct call to Neon Auth's
 * `get-session` endpoint, passing the raw `Cookie` header through explicitly.
 *
 * Deliberately NOT using the SDK's `auth.getSession()` here: that method
 * relies on `next/headers`'s ambient `cookies()`, which only works inside
 * Server Components/Actions/Route Handlers — not in `src/proxy.ts`, which
 * runs outside that request context and only has `NextRequest`. A plain
 * `fetch` with an explicit cookie header works identically in both places,
 * so `src/lib/auth.ts`'s `getUser()` fallback and `src/proxy.ts` share this
 * same function rather than needing two different implementations.
 */
export async function resolveAuthIdentity(
  cookieHeader: string | null | undefined,
): Promise<AuthIdentity | null> {
  if (!cookieHeader) return null;
  try {
    const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/get-session`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: { id?: unknown; email?: unknown } } | null;
    const id = data?.user?.id;
    if (typeof id !== "string" || !id) return null;
    return { id, email: emailFromUnknown(data?.user?.email) };
  } catch {
    return null;
  }
}

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks() {
  if (!jwks) {
    jwks = createRemoteJWKSet(
      new URL(`${process.env.NEON_AUTH_BASE_URL}/.well-known/jwks.json`),
    );
  }
  return jwks;
}

/**
 * Verify a client-supplied bearer access token against Neon Auth's JWKS —
 * fully local after the first key fetch (no per-request round trip), unlike
 * the session-cookie path above. Used for native/mobile clients that call
 * the API directly with a Neon Auth access token instead of a cookie.
 */
export async function resolveBearerIdentity(
  authHeader: string | null,
): Promise<AuthIdentity | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: new URL(process.env.NEON_AUTH_BASE_URL!).origin,
    });
    const sub = typeof payload.sub === "string" ? payload.sub : null;
    if (!sub) return null;
    return { id: sub, email: emailFromUnknown(payload.email) };
  } catch {
    return null;
  }
}
