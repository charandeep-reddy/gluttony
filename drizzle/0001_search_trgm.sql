CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_cities_name_trgm ON "cities" USING gin ("name" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_cities_state_trgm ON "cities" USING gin ("state" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_places_name_trgm ON "places" USING gin ("name" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_places_address_trgm ON "places" USING gin ("address" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_items_name_trgm ON "items" USING gin ("name" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_items_review_trgm ON "items" USING gin ("review" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_visits_review_trgm ON "visits" USING gin ("review" gin_trgm_ops);
