import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { jwt } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db/client";
import {
  authAccounts,
  authJwks,
  authSessions,
  authUsers,
  authVerifications,
} from "@/db/schema";

/**
 * Self-hosted Better Auth instance — the single source of truth for sessions.
 * Runs in-process against the same Neon Postgres as the app (see `src/db/schema.ts`
 * for the `auth_*` tables), so there's no auth service to call over the network.
 *
 * Safe to import anywhere that runs on the Node.js runtime, including `src/proxy.ts`
 * (Next 16 proxies always run on Node — the edge runtime isn't an option there).
 *
 * `auth.api.*` methods take explicit `headers`, so the same instance serves Server
 * Components, Server Actions, Route Handlers and the proxy without any of them
 * depending on `next/headers`' ambient request context.
 */
export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    // Model → Drizzle table map. Keys are Better Auth's model names; the physical
    // tables are `auth_*`-prefixed to dodge the `user`/`session` reserved words.
    schema: {
      user: authUsers,
      session: authSessions,
      account: authAccounts,
      verification: authVerifications,
      jwks: authJwks,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Matches the client-side copy on /login ("at least 6 characters").
    minPasswordLength: 6,
  },
  session: {
    // Signed session payload in a cookie, so the per-request identity lookup in
    // the proxy hits Postgres once a minute instead of once a navigation.
    cookieCache: { enabled: true, maxAge: 60 },
  },
  plugins: [
    // Exposes /api/auth/token + /api/auth/jwks so native clients can hold a JWT
    // and the server can verify it locally (see identity.ts).
    jwt(),
    // Must stay last: lets Server Actions set the session cookie.
    nextCookies(),
  ],
});
