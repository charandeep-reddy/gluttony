// Tests run against a throwaway Postgres (DATABASE_URL) — never a real database.
process.env.BETTER_AUTH_SECRET ??= "vitest-secret-not-used-anywhere-else-0123456789";
process.env.BETTER_AUTH_URL ??= "http://localhost:3200";
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must point at a throwaway Postgres for tests (see .github/workflows/ci.yml).");
}
