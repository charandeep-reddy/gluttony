CREATE INDEX IF NOT EXISTS idx_cities_state_trgm ON "cities" USING gin ("state" gin_trgm_ops);
