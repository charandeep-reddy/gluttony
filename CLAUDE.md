# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal food journal (Next.js App Router) — journal entries, social feed, poll rooms, plus a JSON API surface under `src/app/api/` for a future mobile client. See README.md for the full feature list and Supabase project setup (env vars, storage bucket policies, realtime publication).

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
- Non-schema DDL (extensions, GIN/`pg_trgm`, `ALTER PUBLICATION`, `REPLICA IDENTITY`, RLS policies, data backfills): `pnpm db:generate -- --custom --name=…`, then fill the empty SQL. Live rooms need poll tables on `supabase_realtime` and `REPLICA IDENTITY FULL` on `poll_votes` (see `0002_poll_realtime.sql`).
- Do **not** use `drizzle-kit push` for prod. After a baseline squash on a DB that already has the schema, run `pnpm db:stamp` once so `migrate` does not re-run baseline DDL.

## Auth architecture

- Next 16 proxy: auth lives in `src/proxy.ts` (not `middleware.ts`), backed by `src/lib/supabase/middleware.ts`. It verifies the Supabase session and forwards identity to server components via request headers `x-supabase-user-id` / `x-supabase-user-email` (stripped inbound so they can't be spoofed); stale auth cookies are wiped in the response.
- Server components and Server Actions call `getUser()` / `requireUser()` / `requireProfile()` from `src/lib/auth.ts` — these trust the proxy headers and never re-check auth with the service client (React-`cache()`d per render). `requireUser()` / `requireProfile()` `redirect()` on failure; `requireAdminEmail()` **throws** — admin-gated server actions rely on that error surfacing. Only use `createClient()` (browser-session client) where the proxy didn't cover the route.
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
- Supabase: auth + storage (`images` bucket, public read) + realtime; direct Postgres via Drizzle + `postgres.js` (`src/db/client.ts`, needs `DATABASE_URL`).
- Room board (`src/app/rooms/[code]/board.tsx`) is the only realtime surface: channel `room-${code}`, broadcast `vote` events + `postgres_changes` on `poll_votes`, optimistic UI with a 200ms debounced flush to the `castVote` action.
- Vote casting (`castVoteCore` in `src/db/rooms.ts`) is guest-open by design (no login, no CAPTCHA), so it's rate-limited per `(IP, roomId)` via `src/lib/rate-limit.ts` — an in-memory fixed-window limiter, fine for a single pm2 process but **not** shared across instances (switch to Redis/Upstash if this ever runs clustered or on multiple VPS). Client IP comes from `X-Forwarded-For`/`X-Real-IP` (set by Caddy) via `getClientIp()` — both `castVote` (server action, via `headers()`) and `POST /api/rooms/[code]/vote` (via `req.headers`) thread it into the same core function so the limit can't be bypassed by hitting one path instead of the other.
- PWA via Serwist: `src/app/sw.ts` (HTML navigations are `NetworkOnly` — auth cookies must never be cached; offline fallback `/~offline`), `serwist/[path]/route.ts`, `manifest.ts`; `next.config.ts` wraps with `withSerwist`. Image domains for `next/image` go in `remotePatterns` there.
- `next-env.d.ts` is gitignored; don't commit generated build artifacts.
- Requests authenticate via either the cookie-based Supabase session (web app) or an `Authorization: Bearer <access_token>` header (native/mobile clients using the Supabase SDK directly) — both are resolved in `updateSession()` (`src/lib/supabase/middleware.ts`), which tries the cookie first and falls back to verifying the bearer token against the Auth server (`resolveBearerIdentity()` in `src/lib/supabase/identity.ts`) before forwarding identity via the same `x-supabase-user-id`/`x-supabase-user-email` headers. `getUser()`/`requireApiUser()` don't need to know which one was used.
