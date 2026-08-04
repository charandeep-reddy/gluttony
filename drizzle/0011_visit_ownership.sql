-- Per-user visit ownership + visibility (public | circle | private)
ALTER TABLE "visits" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "visits" ADD COLUMN IF NOT EXISTS "visibility" text DEFAULT 'public' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visits_user_id_idx" ON "visits" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visits_visibility_idx" ON "visits" USING btree ("visibility");
--> statement-breakpoint
-- Legacy rows stay public; assign no owner (catalog archive).
UPDATE "visits" SET "visibility" = 'public' WHERE "visibility" IS NULL OR "visibility" = '';
--> statement-breakpoint
-- Taste follows (viewer follows author → sees their circle visits)
CREATE TABLE IF NOT EXISTS "follows" (
  "id" serial PRIMARY KEY NOT NULL,
  "follower_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "following_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "follows_follower_following_unique" ON "follows" USING btree ("follower_user_id","following_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "follows_follower_user_id_idx" ON "follows" USING btree ("follower_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "follows_following_user_id_idx" ON "follows" USING btree ("following_user_id");
--> statement-breakpoint
-- Soft Pro flag on profiles (no payments yet — admins / manual grants)
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "is_pro" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Activation / funnel events (lightweight first-party analytics)
CREATE TABLE IF NOT EXISTS "product_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "user_id" text,
  "guest_key" text,
  "properties" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_events_name_idx" ON "product_events" USING btree ("name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_events_user_id_idx" ON "product_events" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "product_events_created_at_idx" ON "product_events" USING btree ("created_at");
