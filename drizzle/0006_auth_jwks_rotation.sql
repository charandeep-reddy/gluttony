ALTER TABLE "auth_jwks" ADD COLUMN "expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "auth_jwks" ADD COLUMN "alg" text;--> statement-breakpoint
ALTER TABLE "auth_jwks" ADD COLUMN "crv" text;