ALTER TABLE "items" DROP CONSTRAINT "items_visit_id_visits_id_fk";
--> statement-breakpoint
ALTER TABLE "visits" DROP CONSTRAINT "visits_place_id_places_id_fk";
--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "rating" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "rating" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "visits" ALTER COLUMN "rating" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "visits" ALTER COLUMN "rating" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "slug" text;--> statement-breakpoint
UPDATE "places" AS p SET "slug" = sub.slug
FROM (
  SELECT id, CASE WHEN base = '' THEN 'place-' || id ELSE base || CASE WHEN rn > 1 THEN '-' || id ELSE '' END END AS slug
  FROM (
    SELECT id, city, btrim(regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'), '-') AS base,
      row_number() OVER (PARTITION BY city, btrim(regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'), '-') ORDER BY id) AS rn
    FROM "places"
  ) AS s
) AS sub
WHERE p.id = sub.id;--> statement-breakpoint
ALTER TABLE "places" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "visits" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "items_visit_id_idx" ON "items" USING btree ("visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "places_city_slug_unique" ON "places" USING btree ("city","slug");--> statement-breakpoint
CREATE INDEX "visits_place_id_idx" ON "visits" USING btree ("place_id");