CREATE TABLE "home_meals" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"source" text DEFAULT 'cooked' NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"date" timestamp NOT NULL,
	"title" text NOT NULL,
	"image" text,
	"review" text,
	"rating" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "home_meals" ADD CONSTRAINT "home_meals_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "home_meals_user_id_idx" ON "home_meals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "home_meals_user_id_date_idx" ON "home_meals" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "home_meals_visibility_idx" ON "home_meals" USING btree ("visibility");