import { createNeonAuth } from "@neondatabase/auth/next/server";

/**
 * Singleton Neon Auth instance — exposes Better Auth server methods
 * (`auth.signIn.email()`, `auth.signUp.email()`, `auth.signOut()`, ...) for
 * use in Server Actions and Route Handlers, which run in the App Router's
 * ambient request context that this SDK relies on.
 *
 * Not used directly in `src/proxy.ts` — proxy/middleware runs outside that
 * ambient context (no `next/headers`), so session resolution there goes
 * through a plain `fetch` to Neon Auth's REST API instead (see identity.ts).
 */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
