ALTER TABLE "poll_options" ALTER COLUMN "place_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "poll_rooms" ALTER COLUMN "host_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "poll_options" ADD COLUMN "label" text;--> statement-breakpoint
ALTER TABLE "poll_rooms" ADD COLUMN "host_guest_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "poll_options_room_label_unique" ON "poll_options" USING btree ("room_id","label");--> statement-breakpoint
CREATE INDEX "poll_rooms_host_guest_key_idx" ON "poll_rooms" USING btree ("host_guest_key");--> statement-breakpoint
ALTER TABLE "poll_options" ADD CONSTRAINT "poll_options_place_or_label" CHECK (("poll_options"."place_id" is null) <> ("poll_options"."label" is null));--> statement-breakpoint
ALTER TABLE "poll_rooms" ADD CONSTRAINT "poll_rooms_host_one_of" CHECK (("poll_rooms"."host_user_id" is null) <> ("poll_rooms"."host_guest_key" is null));