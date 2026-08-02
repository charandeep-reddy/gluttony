-- Replace lat/lng with a pasted Google Maps URL.
ALTER TABLE "places" ADD COLUMN "maps_url" text;
--> statement-breakpoint
UPDATE "places"
SET "maps_url" = 'https://www.google.com/maps?q=' || "latitude"::text || ',' || "longitude"::text
WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "places" DROP COLUMN "latitude";
--> statement-breakpoint
ALTER TABLE "places" DROP COLUMN "longitude";
