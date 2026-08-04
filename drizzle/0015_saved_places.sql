CREATE TABLE IF NOT EXISTS "saved_places" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "profiles"("user_id") ON DELETE cascade,
  "place_id" integer NOT NULL REFERENCES "places"("id") ON DELETE cascade,
  "visibility" text DEFAULT 'public' NOT NULL,
  "note" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_places_user_place_unique" ON "saved_places" USING btree ("user_id","place_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_places_user_id_idx" ON "saved_places" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_places_place_id_idx" ON "saved_places" USING btree ("place_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_places_user_id_visibility_idx" ON "saved_places" USING btree ("user_id","visibility");
