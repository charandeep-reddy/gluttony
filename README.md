# Gluttony

Personal food journal — places, visits, dishes — plus collaborative poll rooms.

**Letterboxd for eating:** own your visits, follow palates you trust, decide together in Rooms.

## Setup

1. Env (see `.env.example`):

```bash
DATABASE_URL=postgresql://...
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # server-only; Delete account + image uploads
ADMIN_EMAILS=you@example.com
```

`ADMIN_EMAILS`: only those emails can delete journal entries. Any signed-in user can post and host rooms.

`SUPABASE_SERVICE_ROLE_KEY`: from Supabase → Project Settings → API. Never expose to the client. Required for **Delete account** and **desk image uploads** (service role bypasses Storage RLS after `requireUser()` in the action).

2. Supabase Auth: enable **Email** signup (Authentication → Providers).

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

4. Realtime: migration `0006_poll_rooms.sql` adds `poll_votes` / `poll_options` to `supabase_realtime`. Migration `0007_poll_votes_replica_identity.sql` sets `REPLICA IDENTITY FULL` on `poll_votes` so DELETE payloads include `option_id` / `voter_key`. Confirm in Dashboard → Database → Publications.

5. Apply migrations / run seed as needed, then:

```bash
npm install
npm run dev
```

## Features

- **Your journal:** cities, places, visits, dishes (`/admin`) — visits are owned with visibility (`public` | `circle` | `private`)
- **Public profiles:** `/u/[username]` — follow a palate
- **Circle feed:** signed-in home shows visits from people you follow
- **Random picker:** `/pick` — equal odds; Pro can spin 4★+ only
- **Poll rooms:** `/rooms` — create room, invite by **username**, share link, live percentages; after close → save winner to journal

## Accounts

- `/login` — sign in or sign up
- `/onboarding/username` — claim a unique username for invites
- `/profile` — edit identity, invite groups, Pro status, **Delete account** (removes Auth user, profile, groups, votes, memberships, and rooms you host; journal content stays)

## Pro (manual grants)

Set `profiles.is_pro = true` for a user. Unlocks:

- Private visit visibility
- Pick mode: spin only 4★+ (yours + circle)

Core logging, Rooms, and guest voting stay free.
