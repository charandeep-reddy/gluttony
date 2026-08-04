# AGENTS.md

Personal food journal (Next.js App Router) — journal entries, social feed, poll rooms. See README.md for product/feature overview and Supabase setup.

## Commands

Use **pnpm** (lockfile + workspace config; README's `npm install` is stale). No test suite exists.

```bash
pnpm dev          # next dev (needs .env — see .env.example)
pnpm lint         # eslint only; there is no typecheck script
pnpm build        # next build (runs tsc — the de-facto typecheck)
pnpm seed         # node --env-file=.env scripts/seed.mjs; TRUNCATES items/visits/places/cities
pnpm deploy       # next build && pm2 restart gluttony (production runs under pm2)
pnpm db:generate  # drizzle-kit generate from schema.ts
pnpm db:migrate   # drizzle-kit migrate against DATABASE_URL
pnpm db:stamp     # mark migrations applied without running SQL (existing DBs)
```

Verify changes with `pnpm lint` and `pnpm build`.

## Data caching (critical)

Catalog reads go through `unstable_cache` with TTLs (60–600s) and tags — see `src/db/queries.ts`, `src/db/search.ts`, `src/db/meals.ts`. Tags: `places`, `cities`, `home`, `search`, `items`, `visits`, `meals`, `city:${cityId}`, `place:${placeId}`.

- After any DB write, invalidate affected tags with `revalidateTag(tag, "max")` — Next 16's **two-arg form** (mode `"max"`), not the default single-arg call. Skip this and fresh rows stay hidden until the TTL expires.
- Follow existing helpers: `revalidatePlaceTags()` in `src/lib/create-place.ts` (shared by desk + room create) and the tag-list pattern in `src/app/admin/actions.ts`. Profile/social/saved actions use `revalidatePath(...)` instead — see `src/app/{profile,places,items,u}/actions.ts`.
- `unstable_cache` results are serialized — dates come back as strings; cached query helpers must revive them (`reviveDates()` in `queries.ts`).

## Database migrations (critical)

Migrations are **drizzle-kit managed** under `drizzle/` (SQL + `meta/` snapshots/journal). Schema source of truth is `src/db/schema.ts`.

```bash
pnpm db:generate              # schema diff → new SQL + snapshot
pnpm db:generate -- --custom --name=foo   # empty SQL for non-schema DDL
pnpm db:migrate               # apply pending migrations via DATABASE_URL
pnpm db:stamp                 # mark all local migrations applied (no SQL) — existing DBs after a squash
pnpm db:studio
```

- Schema changes: edit `src/db/schema.ts` → `pnpm db:generate` → review SQL → `pnpm db:migrate`. Do **not** hand-write schema DDL or edit old migration files.
- Non-schema DDL (extensions, GIN/`pg_trgm`, `ALTER PUBLICATION`, `REPLICA IDENTITY`, RLS policies, data backfills): `pnpm db:generate -- --custom --name=…`, then fill the empty SQL. Live rooms need poll tables on `supabase_realtime` and `REPLICA IDENTITY FULL` on `poll_votes` (see `0002_poll_realtime.sql`).
- Do **not** use `drizzle-kit push` for prod. After a baseline squash on a DB that already has the schema, run `pnpm db:stamp` once so `migrate` does not re-run baseline DDL.

## Auth architecture

- Next 16 proxy: auth lives in `src/proxy.ts` (not `middleware.ts`), backed by `src/lib/supabase/middleware.ts`. It verifies the Supabase session and forwards identity to server components via request headers `x-supabase-user-id` / `x-supabase-user-email` (stripped inbound so they can't be spoofed); stale auth cookies are wiped in the response.
- Server components should call `getUser()` / `requireUser()` / `requireProfile()` from `src/lib/auth.ts` — these trust the proxy headers and never re-check auth with the service client (React-`cache()`d per render). Fallback path uses `auth.getClaims()` only, no `getUser()` round trip. Only use `createClient()` (browser-session client) where the proxy didn't cover the route.
- `requireUser()` / `requireProfile()` `redirect()`; `requireAdminEmail()` **throws** — admin-gated server actions rely on that error surfacing.
- `ADMIN_EMAILS` (env) gates delete/edit of journal content via `canDelete()` / `canEdit()`. Any signed-in user with a profile can post visits, save places/items, and host rooms.
- Anonymous poll guests have two key sources: the `poll_voter` server cookie (1yr, UUID-validated by `isGuestVoterKey()`) and client-side `poll_voter_client` in localStorage (anonymous tabs). `resolveVoter()` in `src/lib/auth.ts` merges both; signed-in users vote as their user id. Rooms work fully for guests.

## Structure

- `src/app/` — route groups: `(home)` (public + signed-in feeds), `[city]/(city)` + `[city]/[slug]/(place|items|visits)`, `admin/(desk)` (journal CRUD; edit/delete admin-gated), `rooms/(list)` + `rooms/new` + `rooms/[code]`, `u/[username]` (+ `followers`/`following`), `onboarding`, `profile`, `login`, `pick`, `search`, `places` (directory page + save actions), `items` (actions only), `~offline` (PWA offline fallback). Server actions colocated as `actions.ts` per route; forms use shared `ActionForm` from `src/components/form/`.
- `src/db/` — Drizzle schema + query modules (`queries.ts` cached reads, `social.ts`, `search.ts`, `meals.ts`, `saved-places.ts`, `saved-items.ts`, `profile-page.ts`).
- `src/components/` — app components; shadcn-style primitives in `components/ui/`; admin/desk form fields in `components/admin/` + `components/form/`.
- `src/lib/` — auth, supabase clients (`server.ts` cookie client, `client.ts` singleton browser, `admin.ts` service-role), `storage.ts` (service-role uploads to public `images` bucket — 5MB, jpeg/png/webp/gif only; reuse, don't re-implement), `visibility.ts` (public/close_friends filters — new visit/saved queries must use these, not raw `eq(visibility, ...)`), `events.ts` (first-party analytics inserts into `product_events`, silently swallows errors), plus links/maps/rating/saved-visibility helpers.

## Stack quirks

- Next.js 16 / React 19 / Tailwind v4 (CSS-first config, `@theme` in `globals.css`), `@base-ui/react` headless primitives, `motion`.
- Supabase: auth + storage (`images` bucket, public read) + realtime; direct Postgres via Drizzle + `postgres.js` (`src/db/client.ts`, needs `DATABASE_URL`).
- Room board (`src/app/rooms/[code]/board.tsx`) is the only realtime surface: channel `room-${code}`, broadcast `vote` events + `postgres_changes` on `poll_votes`, optimistic UI with a 200ms debounced flush to the `castVote` action.
- PWA via Serwist: `src/app/sw.ts` (HTML navigations are `NetworkOnly` — auth cookies must never be cached; offline fallback `/~offline`), `serwist/[path]/route.ts`, `manifest.ts`; `next.config.ts` wraps with `withSerwist`. Image domains for `next/image` go in `remotePatterns` there.
- `next-env.d.ts` is gitignored; don't commit generated build artifacts.
