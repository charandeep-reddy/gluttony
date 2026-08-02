CREATE TABLE IF NOT EXISTS "invite_groups" (
  "id" serial PRIMARY KEY NOT NULL,
  "owner_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "name" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invite_groups_owner_name_unique" ON "invite_groups" USING btree ("owner_user_id","name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invite_groups_owner_user_id_idx" ON "invite_groups" USING btree ("owner_user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "invite_group_members" (
  "id" serial PRIMARY KEY NOT NULL,
  "group_id" integer NOT NULL REFERENCES "invite_groups"("id") ON DELETE cascade,
  "member_user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invite_group_members_group_member_unique" ON "invite_group_members" USING btree ("group_id","member_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invite_group_members_member_user_id_idx" ON "invite_group_members" USING btree ("member_user_id");
