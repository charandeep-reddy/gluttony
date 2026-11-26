// DEVELOPMENT ONLY. Adds clearly labelled sample posts so the feed can be built and tested.
// It refuses to run unless DATABASE_URL is a local database whose name contains "test" or "dev".
// It never touches real content: it only creates/removes rows owned by the two fake sample users.
//
//   DATABASE_URL=postgresql://localhost:5432/gluttony_redesign_test \
//     node scripts/seed-dev-feed.mjs
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const u = new URL(url);
const dbName = u.pathname.replace(/^\//, "");
const local = ["localhost", "127.0.0.1", "::1"].includes(u.hostname);
if (process.env.NODE_ENV === "production" || !local || !/(test|dev)/i.test(dbName)) {
  console.error(`Refusing to seed "${dbName}" on ${u.hostname}: this script only runs on a local *test* or *dev* database.`);
  process.exit(1);
}

const sql = postgres(url, { max: 1 });
const CREATOR = { id: "dev-sample-creator", email: "sample-creator@example.test", username: "sample_creator", name: "Sample Creator (dev)" };
const REGULAR = { id: "dev-sample-regular", email: "sample-regular@example.test", username: "sample_regular", name: "Sample Regular (dev)" };
const TAG = "[SAMPLE · dev only]";
// A local file that ships with the app. Real creator photos are NOT used until permission is confirmed.
const SAMPLE_IMAGE = "/icons/icon-512.png";


const place = async (name) => (await sql`select id from places where name = ${name} limit 1`)[0]?.id;
const amul = await place("Amul ice cream"), dolphins = await place("Dolphins"), coffee = await place("Coffee Club");
if (!amul || !dolphins || !coffee) throw new Error("Expected test places (Amul ice cream, Dolphins, Coffee Club) are missing.");

for (const t of [CREATOR, REGULAR]) {
  await sql`insert into auth_user (id, name, email, email_verified) values (${t.id}, ${t.name}, ${t.email}, false) on conflict (id) do nothing`;
  await sql`insert into profiles (user_id, username, display_name) values (${t.id}, ${t.username}, ${t.name}) on conflict (user_id) do nothing`;
}

await sql`delete from visits where user_id in (${CREATOR.id}, ${REGULAR.id})`;

const rows = [
  [CREATOR.id, amul, "public", SAMPLE_IMAGE, `${TAG} Evening walk and snacks with friends.`, "2 days"],
  [CREATOR.id, dolphins, "public", SAMPLE_IMAGE, `${TAG} Tried the pachi karam dosa here.`, "1 day"],
  [CREATOR.id, coffee, "public", SAMPLE_IMAGE, `${TAG} A place with no saved Maps link (no Directions button expected).`, "3 hours"],
  // The three below must NEVER appear in the public feed:
  [CREATOR.id, amul, "close_friends", SAMPLE_IMAGE, `${TAG} CLOSE-FRIENDS POST. MUST NOT APPEAR.`, "1 hour"],
  [REGULAR.id, amul, "public", SAMPLE_IMAGE, `${TAG} NON-CREATOR POST. MUST NOT APPEAR.`, "2 hours"],
  [CREATOR.id, dolphins, "public", null, `${TAG} PUBLIC BUT NO PHOTO. MUST NOT APPEAR.`, "30 minutes"],
];
for (const [uid, pid, vis, img, note, ago] of rows) {
  await sql`insert into visits (place_id, user_id, visibility, image, review, rating, date) values (${pid}, ${uid}, ${vis}, ${img}, ${note}, 0, now() - ${ago}::interval)`;
}
console.log(`Seeded ${rows.length} sample visits into "${dbName}" (3 should appear in the feed, 3 must not).`);
await sql.end();
