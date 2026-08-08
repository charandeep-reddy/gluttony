# Gluttony

Personal food journal — places, visits, dishes — plus collaborative poll rooms.

**Letterboxd for eating:** own your visits, follow palates you trust, decide together in Rooms.

## Setup

1. Env (see `.env.example`):

```bash
DATABASE_URL=postgresql://...                # Neon Postgres
BETTER_AUTH_SECRET=...                       # openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000        # this app's public origin
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=eyJ...             # server-only; image uploads
ADMIN_EMAILS=you@example.com
```

`ADMIN_EMAILS`: only those emails can delete journal entries. Any signed-in user can post and host rooms.

`SUPABASE_SERVICE_ROLE_KEY`: from Supabase → Project Settings → API. Never expose to the client. Required for **desk image uploads** (service role bypasses Storage RLS after `requireUser()` in the action). Account deletion no longer needs it — it runs entirely inside Postgres.

2. **Auth (self-hosted Better Auth):** nothing to provision — email + password auth runs in-process against `DATABASE_URL`, with its tables (`auth_user`, `auth_session`, `auth_account`, `auth_verification`, `auth_jwks`) created by `pnpm db:migrate`. Set `BETTER_AUTH_SECRET` to a random 32-byte value and `BETTER_AUTH_URL` to the app's public origin (it signs cookies and is the JWT issuer, so it must match the real origin in production).

3. Storage bucket `images` — create as **public** so `getPublicUrl` works. Desk uploads use the service role (no insert policy required for those). For public display, allow anonymous read:

```sql
-- Public read (needed for place/dish images in the journal)
create policy "images_public_read"
  on storage.objects for select
  using (bucket_id = 'images');

-- Optional: authenticated insert if you ever upload with the user session client
create policy "images_auth_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'images');
```

4. Realtime (self-hosted Socket.IO): room boards exchange `vote` events over `server/realtime.mjs`, a standalone Socket.IO process — no database publication is needed. Run it alongside `pnpm dev` with `pnpm realtime`; in production pm2 runs it as the `realtime` app (see `ecosystem.config.js`) and Caddy proxies `/socket.io` to it. Set `REALTIME_SECRET` (shared by the app and the sidecar) and point `NEXT_PUBLIC_REALTIME_URL` at the sidecar in dev — leave it empty in production so the socket is same-origin. Keep the sidecar's port private: its `POST /emit` endpoint can broadcast as any voter. The old `0002_poll_realtime.sql` `ALTER PUBLICATION supabase_realtime` statements were Supabase-era history and **abort on Neon**; don't run that migration against a fresh Neon DB.

5. Database:

```bash
pnpm install
# fresh Neon DB: restore the schema from a dump of an existing DB, then
pnpm db:stamp
# (or apply 0000/0001 migrations with pnpm db:migrate — 0002 aborts on Neon, see above)
pnpm seed   # optional; truncates journal tables
pnpm dev
```

## Features

- **Your journal:** cities, places, visits, dishes (`/admin`) — visits are owned with visibility (`public` | `close_friends`)
- **Close friends:** curated list on `/profile` — only they see `close_friends` visits (followers do **not** unlock private notes)
- **Public profiles:** `/u/[username]` — follow a palate for their public feed
- **Home feed:** public visits from people you follow, plus close-friends notes from owners who listed you
- **Random picker:** `/pick` — equal odds for every place
- **Poll rooms:** `/rooms` — create room, invite by username / Close friends / groups, share link, live percentages; after close → Maps + journal

## Accounts

- `/login` — sign in or sign up
- `/onboarding/username` — claim a unique username for invites
- `/profile` — edit identity, Close friends, invite groups, **Delete account** (removes Auth user, profile, groups, votes, memberships, and rooms you host; journal content stays)
