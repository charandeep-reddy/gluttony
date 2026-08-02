INSERT INTO "cities" ("name", "slug")
SELECT DISTINCT "city",
  CASE WHEN base = '' THEN 'place-' || id::text ELSE base || CASE WHEN rn > 1 THEN '-' || id::text ELSE '' END END AS slug
FROM (
  SELECT "city", "id", btrim(regexp_replace(lower("city"), '[^a-z0-9]+', '-', 'g'), '-') AS base,
    row_number() OVER (PARTITION BY btrim(regexp_replace(lower("city"), '[^a-z0-9]+', '-', 'g'), '-') ORDER BY "id") AS rn
  FROM "places"
) AS s
ON CONFLICT DO NOTHING;
--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "city_id" integer;--> statement-breakpoint
UPDATE "places" SET "city_id" = "cities"."id"
FROM "cities" WHERE "cities"."name" = "places"."city";--> statement-breakpoint
ALTER TABLE "places" ALTER COLUMN "city_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DROP INDEX "places_city_slug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "places_city_id_slug_unique" ON "places" USING btree ("city_id","slug");--> statement-breakpoint
CREATE INDEX "places_city_id_idx" ON "places" USING btree ("city_id");--> statement-breakpoint
ALTER TABLE "places" DROP COLUMN "city";
