-- Drop Pro: migrate private visits to circle, remove is_pro
UPDATE "visits" SET "visibility" = 'circle' WHERE "visibility" = 'private';
--> statement-breakpoint
ALTER TABLE "profiles" DROP COLUMN IF EXISTS "is_pro";
