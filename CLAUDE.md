# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal food journal (Next.js App Router) — journal entries, social feed, poll rooms, plus a JSON API surface under `src/app/api/` for a future mobile client. Postgres + Auth run on Neon; realtime is a self-hosted Socket.IO sidecar; Supabase is now scoped to Storage only. See README.md for the full feature list and env var setup.

## Commands

Use **pnpm** (lockfile + workspace config; README's `npm install` is stale). No test suite exists.

```bash
pnpm dev          # next dev (needs .env — see .env.example)
pnpm lint         # eslint only; there is no typecheck script
pnpm build        # next build (runs tsc — the de-facto typecheck)
pnpm seed         # node --env-file=.env scripts/seed.mjs; TRUNCATES items/visits/places/cities
pnpm deploy       # next build && pm2 restart gluttony (production runs under pm2, behind Caddy)
pnpm db:generate  # drizzle-kit generate from schema.ts
pnpm db:migrate   # drizzle-kit migrate against DATABASE_URL
pnpm db:stamp     # mark migrations applied without running SQL (existing DBs)
pnpm db:studio    # drizzle-kit studio
```

Verify changes with `pnpm lint` and `pnpm build`. `next build` and a running `next dev` must not be run concurrently against the same `.next` directory — the build corrupts the dev server's cache and crashes it.

## Data caching (critical)

Catalog reads go through `unstable_cache` with TTLs (60–600s) and tags — see `src/db/queries.ts` and `src/db/search.ts`. Tags: `places`, `cities`, `home`, `search`, `items`, `visits`, `city:${cityId}`, `place:${placeId}`.

- After any DB write, invalidate affected tags with `revalidateTag(tag, "max")` — Next 16's **two-arg form** (mode `"max"`), not the default single-arg call. Skip this and fresh rows stay hidden until the TTL expires.
- Follow existing helpers: `revalidatePlaceTags()` in `src/lib/create-place.ts` (shared by desk + room create) and the tag-list pattern in `src/app/admin/actions.ts`. Profile/social/saved actions use `revalidatePath(...)` instead — see the `*Core` functions in `src/db/{profile-actions,saved-places,saved-items,social}.ts`.
- `unstable_cache` results are serialized — dates come back as strings; cached query helpers must revive them (`reviveDates()` in `queries.ts`).

## Database migrations (critical)

Migrations are **drizzle-kit managed** under `drizzle/` (SQL + `meta/` snapshots/journal). Schema source of truth is `src/db/schema.ts`.

```bash
pnpm db:generate              # schema diff → new SQL + snapshot
pnpm db:generate -- --custom --name=foo   # empty SQL for non-schema DDL
pnpm db:migrate               # apply pending migrations via DATABASE_URL
pnpm db:stamp                 # mark all local migrations applied (no SQL) — existing DBs after a squash
```

- Schema changes: edit `src/db/schema.ts` → `pnpm db:generate` → review SQL → `pnpm db:migrate`. Do **not** hand-write schema DDL or edit old migration files.
- Non-schema DDL (extensions, GIN/`pg_trgm`, RLS policies, data backfills): `pnpm db:generate -- --custom --name=…`, then fill the empty SQL.
- Do **not** use `drizzle-kit push` for prod. After a baseline squash on a DB that already has the schema, run `pnpm db:stamp` once so `migrate` does not re-run baseline DDL.
- `0002_poll_realtime.sql` is Supabase-Realtime-era history — its `ALTER PUBLICATION supabase_realtime` statements **abort on Neon** (no such publication exists there; the `DO $$ EXCEPTION WHEN duplicate_object` guard only catches "already exists," not "doesn't exist"). A fresh Neon DB can't run `pnpm db:migrate` cleanly from `0000`. For prod (and any new environment restored from a schema dump), use `pnpm db:stamp` after applying the schema rather than running the migration history — see the room-board bullet in Stack quirks.

## Auth architecture

- Auth is **self-hosted Better Auth** (`src/lib/better-auth/`) — no auth service to call; it runs in-process against the same Neon Postgres as the app. Needs `BETTER_AUTH_SECRET` + `BETTER_AUTH_URL` (the app's public origin: signs cookies, and is the JWT issuer/audience — it must match the real origin or bearer verification fails). Supabase still backs only Storage (`images` bucket). Next 16 proxy: auth lives in `src/proxy.ts` (not `middleware.ts`), backed by `src/lib/better-auth/middleware.ts`. It resolves identity and forwards it to server components via request headers `x-supabase-user-id` / `x-supabase-user-email` (names kept from the Supabase era — internal constants now, renaming everywhere is pure churn; stripped inbound so they can't be spoofed); stale auth cookies are wiped in the response.
- Better Auth's tables are **`auth_*`-prefixed in the public schema**, declared in `src/db/schema.ts` and mapped model→table in `src/lib/better-auth/server.ts`'s `drizzleAdapter` (`user` → `authUsers`, etc.). The prefix avoids the `user`/`session` reserved words. Drizzle **property keys must stay camelCase and match Better Auth's field names exactly** (`emailVerified`, `expiresAt`, …) — the adapter resolves columns as `schema[model][field]`; the physical column names are free to be snake_case. Schema changes still go through `pnpm db:generate` like any other table.
- Session resolution (`src/lib/better-auth/identity.ts`'s `resolveAuthIdentity()`) calls `auth.api.getSession({ headers })` with **headers passed explicitly**, never `next/headers`' ambient `cookies()` — that's what lets `src/proxy.ts` (which only has `NextRequest`) and `src/lib/auth.ts`'s `getUser()` fallback share one implementation. Proxies always run on the **Node.js runtime** in Next 16 (edge isn't an option, and setting `runtime` in `proxy.ts` throws), so the DB-backed session lookup is legal there. `session.cookieCache` (60s, see server.ts) keeps most of those lookups off Postgres.
- `src/lib/better-auth/server.ts` exports the singleton `auth` for Server Actions/Route Handlers — `auth.api.signInEmail({ body, headers })` / `signUpEmail` / `signOut` (see `src/app/login/actions.ts`). These **throw `APIError`** on expected failures (bad credentials, duplicate email) rather than returning `{ error }`; catch it and map to form state, and let everything else — including Next's `redirect()` signal — propagate. The `nextCookies()` plugin must stay **last** in the plugin array or Server Actions won't set the session cookie. The browser client (`src/lib/better-auth/client.ts`, `"use client"`) talks same-origin to `/api/auth/*`, mounted via `src/app/api/auth/[...all]/route.ts` (`toNextJsHandler(auth)`).
- Account deletion (`deleteMyAccountCore` in `src/db/profile-actions.ts`) is a **single atomic transaction** — the auth tables live in the same database as the app's own, so the `auth_user` row (cascading to `auth_session`/`auth_account`) and all app data are deleted together with no orphan-record risk. Sign out **before** deleting (not after) — once the user/session rows are gone there's nothing left for `signOut()` to invalidate. There is deliberately **no FK from `profiles.user_id` to `auth_user.id`**: the Better Auth cutover created empty auth tables, so pre-existing profiles rows reference user ids that no longer exist and would fail the constraint.
- Server components and Server Actions call `getUser()` / `requireUser()` / `requireProfile()` from `src/lib/auth.ts` — these trust the proxy headers and never re-check auth (React-`cache()`d per render). `requireUser()` / `requireProfile()` `redirect()` on failure; `requireAdminEmail()` **throws** — admin-gated server actions rely on that error surfacing.
- Route Handlers under `src/app/api/` use `requireApiUser()` / `requireApiProfile()` from `src/lib/api.ts` instead — same identity resolution, but they **throw** an `ApiError` (401/403) rather than `redirect()`, so `apiErrorResponse()` can turn it into a clean JSON error. Never call the redirect-based `requireUser()`/`requireProfile()` from a route handler.
- `ADMIN_EMAILS` (env) gates delete/edit of journal content via `canDelete()` / `canEdit()`. Any signed-in user with a profile can post visits, save places/items, and host rooms.
- Anonymous poll guests have two key sources: the `poll_voter` server cookie (1yr, UUID-validated by `isGuestVoterKey()`) and client-side `poll_voter_client` in localStorage (anonymous tabs). `resolveVoter()` in `src/lib/auth.ts` merges both; signed-in users vote as their user id. Rooms work fully for guests — no name or sign-up required.

### Server action security — do not export raw `userId` parameters

Every function exported from a file with `"use server"` at the top (including re-exports of functions imported from elsewhere) becomes a **directly client-invokable endpoint**, regardless of which page actually calls it. A function like `listMyRooms(userId: string)` living in such a file is callable by any client with an arbitrary `userId`, leaking that user's private data — this has happened twice in this codebase (`joinRoomAsMember`, then `listMyGroups`/`listMyCloseFriends`/`listMyRooms`/a re-exported `listCloseFriends`) and was fixed both times by having the function call `requireUser()` internally instead of trusting a passed-in id.

Rule: a `"use server"`-exported function must derive the caller's identity itself (`requireUser()`/`requireProfile()`), never accept it as a parameter. Business logic that legitimately needs a raw `userId` parameter (because it's shared with a Route Handler that resolves identity differently) belongs in a plain module without `"use server"` — see `src/db/rooms.ts`'s `addPollMember`.

## Structure

- `src/app/` — route groups: `(home)` (public + signed-in feeds), `[city]/(city)` + `[city]/[slug]/(place|items|visits)`, `admin/(desk)` (journal CRUD; edit/delete admin-gated, web-only — no API routes), `rooms/(list)` + `rooms/new` + `rooms/[code]`, `u/[username]` (+ `followers`/`following`), `onboarding`, `profile`, `login`, `pick`, `search`, `places` (directory page + save actions), `items` (actions only), `~offline` (PWA offline fallback). Server actions colocated as `actions.ts` per route; forms use shared `ActionForm` from `src/components/form/`.
- `src/app/api/` — Route Handlers mirroring the server actions for `/rooms`, `/me` (own profile/groups/close-friends), `/places`, `/items`, `/users/[username]` (public profile + follow). Each route is a thin wrapper: resolve identity with `requireApiUser()`/`requireApiProfile()`, call the same `*Core` function the server action calls, map the result to a `NextResponse`. Wrap the whole handler body in try/catch → `apiErrorResponse(err)`.
- `src/db/` — Drizzle schema + query modules. Read-side: `queries.ts` (cached reads), `search.ts`, `social.ts`, `saved-places.ts`, `saved-items.ts`, `profile-page.ts` (single-loader profile page, ~2 round trips instead of ~13). Mutation-side: `rooms.ts` and `profile-actions.ts` hold the `*Core` functions shared between server actions and API routes — these are plain modules (no `"use server"`) so their functions aren't auto-exposed as client-callable actions; see the security note above.
- `src/components/` — app components; shadcn-style primitives in `components/ui/`; admin/desk form fields in `components/admin/` + `components/form/`.
- `src/lib/` — `auth.ts` (session/profile helpers, guest voter resolution), `api.ts` (`ApiError`, `requireApiUser`/`requireApiProfile`, `apiErrorResponse` — the Route Handler equivalents of `auth.ts`), supabase clients (`server.ts` cookie client, `client.ts` singleton browser, `admin.ts` service-role), `storage.ts` (service-role uploads to public `images` bucket — 5MB, jpeg/png/webp/gif only; reuse, don't re-implement), `visibility.ts` (public/close_friends filters — new visit/saved queries must use these, not raw `eq(visibility, ...)`), `events.ts` (first-party analytics inserts into `product_events`, silently swallows errors), plus links/maps/rating/saved-visibility helpers.

## Stack quirks

- Next.js 16 / React 19 / Tailwind v4 (CSS-first config, `@theme` in `globals.css`), `@base-ui/react` headless primitives, `motion`.
- **Neon**: Postgres only (Drizzle + `postgres.js`, `src/db/client.ts`, needs `DATABASE_URL`); auth is self-hosted Better Auth in that same database (`src/lib/better-auth/`), not a Neon product. **Supabase**: Storage only (`images` bucket, public read, `src/lib/storage.ts` — unchanged) — no longer the primary database, auth provider, or message bus. Moved off Supabase's free-tier Postgres because it was the confirmed bottleneck under concurrent load (isolated benchmark: Neon ~2.2x faster at p50 for the same query pattern).
- Room board (`src/app/rooms/[code]/board.tsx`) is the only realtime surface: Socket.IO room `room-${code}`, `vote` events, optimistic UI with a 200ms debounced flush to the `castVote` action. The bus is **`server/realtime.mjs`**, a standalone Socket.IO process run by pm2 as a separate `realtime` app (`pnpm realtime` in dev) — deliberately **fork mode, `instances: 1`**: Socket.IO needs every request of a connection to hit the same process, so hosting it inside the 2-instance Next cluster would require sticky sessions *and* a Redis adapter. One process means its in-memory room registry is the whole state. Two write paths into it, both relayed to the room: browsers `emit("vote", …)` before the server round trip (pure relay, zero authority — rooms are guest-open), and Next POSTs `/emit` with `x-realtime-secret` after the DB write (`sendVoteBroadcast()` in `src/lib/realtime.ts`, fire-and-forget with a 2s timeout). **`/emit` can spoof any voter — keep `:3002` private and never proxy that path.** Caddy proxies only `/socket.io` to it so the browser socket is same-origin in prod (`NEXT_PUBLIC_REALTIME_URL` empty; set it to the sidecar's origin in dev). Clients ignore echoes of their own `voterKey`. Room code is validated `[a-z0-9]{8}` on both paths and joined during the handshake (via `auth.code`) so reconnects re-join with no round trip.
- `drizzle/0002_poll_realtime.sql`'s `ALTER PUBLICATION supabase_realtime` statements are dead history from two migrations ago — Supabase Realtime is gone entirely, and before that the board had already stopped subscribing to `postgres_changes` on `poll_votes` (WAL-tailing only worked while the data lived in Supabase's own Postgres). They abort on a fresh Neon DB, so bootstrap via `pnpm db:stamp` after restoring a schema dump rather than running that migration's SQL directly.
- Vote casting (`castVoteCore` in `src/db/rooms.ts`) is guest-open by design (no login, no CAPTCHA), so it's rate-limited per `(IP, roomId)` via `src/lib/rate-limit.ts` — an in-memory fixed-window limiter. `gluttony` runs as a **2-instance pm2 cluster** (`pm2 start ... -i 2`, matches the VPS's 2 vCPUs) — the limiter's per-instance ceiling (`VOTE_LIMIT_COMBINED / PM2_INSTANCE_COUNT`) is manually halved to compensate, since each instance only sees roughly half of a given IP's round-robined requests. Bump `PM2_INSTANCE_COUNT` in `src/db/rooms.ts` if the instance count ever changes — there's no way to read pm2's actual instance count from inside the process. Client IP comes from `X-Forwarded-For`/`X-Real-IP` (set by Caddy) via `getClientIp()` — both `castVote` (server action, via `headers()`) and `POST /api/rooms/[code]/vote` (via `req.headers`) thread it into the same core function so the limit can't be bypassed by hitting one path instead of the other.
- PWA via Serwist: `src/app/sw.ts` (HTML navigations are `NetworkOnly` — auth cookies must never be cached; offline fallback `/~offline`), `serwist/[path]/route.ts`, `manifest.ts`; `next.config.ts` wraps with `withSerwist`. Image domains for `next/image` go in `remotePatterns` there.
- `next-env.d.ts` is gitignored; don't commit generated build artifacts.
- Requests authenticate via either the cookie-based Better Auth session (web app) or an `Authorization: Bearer <jwt>` header (native/mobile clients, which fetch a JWT from `GET /api/auth/token`) — both resolved in `updateSession()` (`src/lib/better-auth/middleware.ts`), which tries the cookie first (`resolveAuthIdentity()`) and falls back to JWKS bearer verification (`resolveBearerIdentity()` in `src/lib/better-auth/identity.ts`) before forwarding identity via the same `x-supabase-user-id`/`x-supabase-user-email` headers. `getUser()`/`requireApiUser()` don't need to know which one was used. The JWKS comes from the `jwt` plugin's `auth.api.getJwks()` read straight out of Postgres and cached in module scope via `jose`'s `createLocalJWKSet` — no HTTP self-fetch to our own `/api/auth/jwks`; a verify failure clears the cache and retries once so key rotation self-heals.
