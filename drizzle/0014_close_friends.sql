CREATE TABLE IF NOT EXISTS "close_friends" (
  "id" serial PRIMARY KEY NOT NULL,
  "owner_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "friend_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "close_friends_owner_friend_unique" ON "close_friends" USING btree ("owner_user_id","friend_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "close_friends_owner_user_id_idx" ON "close_friends" USING btree ("owner_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "close_friends_friend_user_id_idx" ON "close_friends" USING btree ("friend_user_id");
--> statement-breakpoint
UPDATE "visits" SET "visibility" = 'close_friends' WHERE "visibility" IN ('circle', 'private');
