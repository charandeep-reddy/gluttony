CREATE INDEX IF NOT EXISTS "visits_user_id_date_idx" ON "visits" USING btree ("user_id","date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visits_place_id_visibility_date_idx" ON "visits" USING btree ("place_id","visibility","date");
