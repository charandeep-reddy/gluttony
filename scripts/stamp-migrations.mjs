/**
 * Mark all local drizzle migrations as applied without running SQL.
 * Use after a baseline squash on a DB that already has the schema.
 *
 *   node --env-file=.env scripts/stamp-migrations.mjs
 *   node --env-file=.env scripts/stamp-migrations.mjs --dry-run
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const dryRun = process.argv.includes("--dry-run");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const journal = JSON.parse(
  readFileSync(join("drizzle", "meta", "_journal.json"), "utf8"),
);

const sqlFiles = readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort();

const byTag = new Map(
  sqlFiles.map((f) => [f.replace(/\.sql$/, ""), f]),
);

const rows = [];
for (const entry of journal.entries) {
  const file = byTag.get(entry.tag);
  if (!file) {
    console.error(`Missing SQL for journal tag ${entry.tag}`);
    process.exit(1);
  }
  const sql = readFileSync(join("drizzle", file), "utf8");
  const hash = createHash("sha256").update(sql).digest("hex");
  rows.push({ tag: entry.tag, hash, created_at: String(entry.when) });
}

console.log(
  dryRun ? "Would stamp:" : "Stamping:",
  rows.map((r) => `${r.tag} (${r.hash.slice(0, 12)}…)`).join("\n  "),
);

if (dryRun) process.exit(0);

const sql = postgres(url, { max: 1 });
try {
  await sql`create schema if not exists drizzle`;
  await sql`
    create table if not exists drizzle.__drizzle_migrations (
      id serial primary key,
      hash text not null,
      created_at bigint
    )
  `;
  await sql.begin(async (tx) => {
    await tx`delete from drizzle.__drizzle_migrations`;
    for (const row of rows) {
      await tx`
        insert into drizzle.__drizzle_migrations ("hash", "created_at")
        values (${row.hash}, ${row.created_at})
      `;
    }
  });
  const applied = await sql`
    select id, hash, created_at from drizzle.__drizzle_migrations order by id
  `;
  console.log(`Done. ${applied.length} migration(s) marked applied.`);
} finally {
  await sql.end({ timeout: 1 });
}
