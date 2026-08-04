CREATE TABLE "cities" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"state" text,
	CONSTRAINT "cities_name_unique" UNIQUE("name"),
	CONSTRAINT "cities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "close_friends" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_user_id" text NOT NULL,
	"friend_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follows" (
	"id" serial PRIMARY KEY NOT NULL,
	"follower_user_id" text NOT NULL,
	"following_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invite_group_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"group_id" integer NOT NULL,
	"member_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invite_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_user_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" serial PRIMARY KEY NOT NULL,
	"visit_id" integer NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"price" integer,
	"review" text,
	"rating" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"image" text,
	"address" text NOT NULL,
	"city_id" integer NOT NULL,
	"maps_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_options" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"place_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"host_user_id" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"show_voters" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"id" serial PRIMARY KEY NOT NULL,
	"option_id" integer NOT NULL,
	"voter_key" text NOT NULL,
	"display_name" text NOT NULL,
	"value" smallint NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"user_id" text,
	"guest_key" text,
	"properties" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"item_id" integer NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_places" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"place_id" integer NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" serial PRIMARY KEY NOT NULL,
	"place_id" integer NOT NULL,
	"user_id" text,
	"visibility" text DEFAULT 'public' NOT NULL,
	"date" timestamp NOT NULL,
	"review" text,
	"rating" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "close_friends" ADD CONSTRAINT "close_friends_owner_user_id_profiles_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "close_friends" ADD CONSTRAINT "close_friends_friend_user_id_profiles_user_id_fk" FOREIGN KEY ("friend_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_follower_user_id_profiles_user_id_fk" FOREIGN KEY ("follower_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follows" ADD CONSTRAINT "follows_following_user_id_profiles_user_id_fk" FOREIGN KEY ("following_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_group_members" ADD CONSTRAINT "invite_group_members_group_id_invite_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."invite_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_group_members" ADD CONSTRAINT "invite_group_members_member_user_id_profiles_user_id_fk" FOREIGN KEY ("member_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_groups" ADD CONSTRAINT "invite_groups_owner_user_id_profiles_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_members" ADD CONSTRAINT "poll_members_room_id_poll_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."poll_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_options" ADD CONSTRAINT "poll_options_room_id_poll_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."poll_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_options" ADD CONSTRAINT "poll_options_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_option_id_poll_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."poll_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_places" ADD CONSTRAINT "saved_places_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_places" ADD CONSTRAINT "saved_places_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "close_friends_owner_friend_unique" ON "close_friends" USING btree ("owner_user_id","friend_user_id");--> statement-breakpoint
CREATE INDEX "close_friends_owner_user_id_idx" ON "close_friends" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "close_friends_friend_user_id_idx" ON "close_friends" USING btree ("friend_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "follows_follower_following_unique" ON "follows" USING btree ("follower_user_id","following_user_id");--> statement-breakpoint
CREATE INDEX "follows_follower_user_id_idx" ON "follows" USING btree ("follower_user_id");--> statement-breakpoint
CREATE INDEX "follows_following_user_id_idx" ON "follows" USING btree ("following_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invite_group_members_group_member_unique" ON "invite_group_members" USING btree ("group_id","member_user_id");--> statement-breakpoint
CREATE INDEX "invite_group_members_member_user_id_idx" ON "invite_group_members" USING btree ("member_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invite_groups_owner_name_unique" ON "invite_groups" USING btree ("owner_user_id","name");--> statement-breakpoint
CREATE INDEX "invite_groups_owner_user_id_idx" ON "invite_groups" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "items_visit_id_idx" ON "items" USING btree ("visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "places_city_id_slug_unique" ON "places" USING btree ("city_id","slug");--> statement-breakpoint
CREATE INDEX "places_city_id_idx" ON "places" USING btree ("city_id");--> statement-breakpoint
CREATE UNIQUE INDEX "poll_members_room_user_unique" ON "poll_members" USING btree ("room_id","user_id");--> statement-breakpoint
CREATE INDEX "poll_members_user_id_idx" ON "poll_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "poll_options_room_place_unique" ON "poll_options" USING btree ("room_id","place_id");--> statement-breakpoint
CREATE INDEX "poll_options_room_id_idx" ON "poll_options" USING btree ("room_id");--> statement-breakpoint
CREATE UNIQUE INDEX "poll_rooms_code_unique" ON "poll_rooms" USING btree ("code");--> statement-breakpoint
CREATE INDEX "poll_rooms_host_user_id_idx" ON "poll_rooms" USING btree ("host_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "poll_votes_option_voter_unique" ON "poll_votes" USING btree ("option_id","voter_key");--> statement-breakpoint
CREATE INDEX "poll_votes_option_id_idx" ON "poll_votes" USING btree ("option_id");--> statement-breakpoint
CREATE INDEX "product_events_name_idx" ON "product_events" USING btree ("name");--> statement-breakpoint
CREATE INDEX "product_events_user_id_idx" ON "product_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "product_events_created_at_idx" ON "product_events" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_username_unique" ON "profiles" USING btree ("username");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_items_user_item_unique" ON "saved_items" USING btree ("user_id","item_id");--> statement-breakpoint
CREATE INDEX "saved_items_user_id_idx" ON "saved_items" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "saved_items_item_id_idx" ON "saved_items" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "saved_items_user_id_visibility_idx" ON "saved_items" USING btree ("user_id","visibility");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_places_user_place_unique" ON "saved_places" USING btree ("user_id","place_id");--> statement-breakpoint
CREATE INDEX "saved_places_user_id_idx" ON "saved_places" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "saved_places_place_id_idx" ON "saved_places" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "saved_places_user_id_visibility_idx" ON "saved_places" USING btree ("user_id","visibility");--> statement-breakpoint
CREATE INDEX "visits_place_id_idx" ON "visits" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "visits_user_id_idx" ON "visits" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "visits_visibility_idx" ON "visits" USING btree ("visibility");--> statement-breakpoint
CREATE INDEX "visits_user_id_date_idx" ON "visits" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "visits_place_id_visibility_date_idx" ON "visits" USING btree ("place_id","visibility","date");