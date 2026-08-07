import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from "jose";
import type { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/better-auth/server";

export type AuthIdentity = { id: string; email?: string };

function emailFromUnknown(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

// Better Auth cookies: `better-auth.session_token` plus `better-auth.session_data`
// (the cookie cache) and friends, each gaining a `__Secure-` prefix over https.
export function isAuthCookieName(name: string): boolean {
  return name.includes("better-auth.");
}

function isSessionCookieName(name: string): boolean {
  return name.includes("better-auth.session_token");
}

export function hasAuthCookie(cookies: { name: string }[]): boolean {
  return cookies.some((c) => isSessionCookieName(c.name));
}

/**
 * Wipe stale/corrupt auth cookies from the response so the browser stops
 * sending them. Users shouldn't need to clear site data by hand. Clears the
 * cookie-cache cookie too — a stale cache alongside a dead session token is
 * exactly the state that gets a user stuck.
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
 * Resolve identity from the session cookie. Better Auth runs in-process, so this
 * is a local call rather than a round trip to an auth service — and with the
 * cookie cache enabled (see server.ts) most calls don't even reach Postgres.
 *
 * Takes `headers` explicitly instead of reading `next/headers`, so `src/proxy.ts`
 * (which only has a `NextRequest`) and `src/lib/auth.ts` (which has the ambient
 * request context) can share one implementation.
 */
export async function resolveAuthIdentity(
  headers: Headers,
): Promise<AuthIdentity | null> {
  try {
    const session = await auth.api.getSession({ headers });
    const id = session?.user?.id;
    if (typeof id !== "string" || !id) return null;
    return { id, email: emailFromUnknown(session?.user?.email) };
  } catch (err) {
    // A *thrown* error is never "just signed out" — it means session resolution
    // is broken (bad secret, JWKS it can't decrypt, DB unreachable). Returning
    // null silently turns that into a site-wide, invisible "everyone is logged
    // out". Callers still get null so the request degrades to signed-out, but
    // the cause has to reach the logs.
    console.error("[auth] session resolution failed:", err);
    return null;
  }
}

let jwks: ReturnType<typeof createLocalJWKSet> | undefined;

async function getJwks() {
  if (!jwks) {
    // Reads the signing keys straight out of Postgres via the jwt plugin — no
    // HTTP round trip to our own /api/auth/jwks endpoint.
    const keySet = (await auth.api.getJwks()) as JSONWebKeySet;
    jwks = createLocalJWKSet(keySet);
  }
  return jwks;
}

/**
 * Verify a client-supplied bearer access token against the JWKS published by the
 * `jwt` plugin — local key material, no per-request round trip. Used by
 * native/mobile clients that hold a JWT (from GET /api/auth/token) instead of a
 * session cookie.
 */
export async function resolveBearerIdentity(
  authHeader: string | null,
): Promise<AuthIdentity | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;

  const verify = async () =>
    jwtVerify(token, await getJwks(), {
      issuer: process.env.BETTER_AUTH_URL,
      audience: process.env.BETTER_AUTH_URL,
    });

  try {
    let result;
    try {
      result = await verify();
    } catch {
      // Cached key set may predate a key rotation — refetch once before failing.
      jwks = undefined;
      result = await verify();
    }
    const sub = typeof result.payload.sub === "string" ? result.payload.sub : null;
    if (!sub) return null;
    return { id: sub, email: emailFromUnknown(result.payload.email) };
  } catch {
    return null;
  }
}
