# Gluttony

Personal food journal — places, visits, dishes.

## Setup

1. Copy env vars (see `.env`):

```bash
DATABASE_URL=postgresql://...
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
ADMIN_EMAILS=you@example.com
```

`ADMIN_EMAILS` is a comma-separated list. Any signed-in Supabase user can post; only listed emails can delete.

2. Create an Auth user in the Supabase dashboard (Authentication → Users → Add user).

3. Create a public Storage bucket named `images`:
   - Public bucket
   - Policy: `SELECT` for everyone (or public read)
   - Policy: `INSERT` for `authenticated`

Example policies:

```sql
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do update set public = true;

create policy "Public read images"
on storage.objects for select
using (bucket_id = 'images');

create policy "Authenticated upload images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'images');
```

4. Run the app:

```bash
npm install
npm run dev
```

## Admin

- Login: `/login`
- Desk: `/admin`
- Log visit: `/admin/visit/new`
- Create city / place / dish under `/admin/.../new`
