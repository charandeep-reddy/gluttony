CREATE TABLE IF NOT EXISTS "profiles" (
  "user_id" text PRIMARY KEY NOT NULL,
  "username" text NOT NULL,
  "display_name" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_username_unique" ON "profiles" USING btree ("username");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "poll_rooms" (
  "id" serial PRIMARY KEY NOT NULL,
  "code" text NOT NULL,
  "title" text NOT NULL,
  "host_user_id" text NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "poll_rooms_code_unique" ON "poll_rooms" USING btree ("code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "poll_rooms_host_user_id_idx" ON "poll_rooms" USING btree ("host_user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "poll_members" (
  "id" serial PRIMARY KEY NOT NULL,
  "room_id" integer NOT NULL REFERENCES "poll_rooms"("id") ON DELETE cascade,
  "user_id" text NOT NULL,
  "role" text DEFAULT 'member' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "poll_members_room_user_unique" ON "poll_members" USING btree ("room_id","user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "poll_members_user_id_idx" ON "poll_members" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "poll_options" (
  "id" serial PRIMARY KEY NOT NULL,
  "room_id" integer NOT NULL REFERENCES "poll_rooms"("id") ON DELETE cascade,
  "place_id" integer NOT NULL REFERENCES "places"("id") ON DELETE cascade,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "poll_options_room_place_unique" ON "poll_options" USING btree ("room_id","place_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "poll_options_room_id_idx" ON "poll_options" USING btree ("room_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "poll_votes" (
  "id" serial PRIMARY KEY NOT NULL,
  "option_id" integer NOT NULL REFERENCES "poll_options"("id") ON DELETE cascade,
  "voter_key" text NOT NULL,
  "display_name" text NOT NULL,
  "value" smallint NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "poll_votes_option_voter_unique" ON "poll_votes" USING btree ("option_id","voter_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "poll_votes_option_id_idx" ON "poll_votes" USING btree ("option_id");
--> statement-breakpoint
ALTER TABLE "poll_votes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "poll_options" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "poll_votes_public_read" ON "poll_votes" FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY "poll_options_public_read" ON "poll_options" FOR SELECT USING (true);
--> statement-breakpoint
ALTER PUBLICATION supabase_realtime ADD TABLE "poll_votes";
--> statement-breakpoint
ALTER PUBLICATION supabase_realtime ADD TABLE "poll_options";
