CREATE TABLE IF NOT EXISTS "saved_items" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "item_id" integer NOT NULL REFERENCES "items"("id") ON DELETE cascade,
  "visibility" text DEFAULT 'public' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_items_user_item_unique" ON "saved_items" USING btree ("user_id","item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_items_user_id_idx" ON "saved_items" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_items_item_id_idx" ON "saved_items" USING btree ("item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_items_user_id_visibility_idx" ON "saved_items" USING btree ("user_id","visibility");
