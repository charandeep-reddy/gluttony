import postgres from "postgres";

/**
 * Seed a city + two places into the throwaway test DB (never a real database).
 * Idempotent with stable ids: the app's `unstable_cache` persists under
 * .next/cache across server restarts, so delete-and-recreate would leave stale ids cached.
 */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL must point at a throwaway Postgres.");
  const sql = postgres(url, { max: 1 });
  try {
    const [city] = await sql`
      insert into cities (name, slug, state) values ('Smoketown', 'smoketown', 'Test')
      on conflict (slug) do update set name = excluded.name returning id`;
    await sql`
      insert into places (name, slug, address, city_id, maps_url) values
        ('Smoke Cafe', 'smoke-cafe', '1 Test Road', ${city!.id}, 'https://maps.example.test/smoke-cafe'),
        ('Smoke Diner', 'smoke-diner', '2 Test Road', ${city!.id}, null)
      on conflict (city_id, slug) do nothing`;
  } finally {
    await sql.end();
  }
}
