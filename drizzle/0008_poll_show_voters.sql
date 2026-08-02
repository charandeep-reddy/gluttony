ALTER TABLE "poll_rooms"
  ADD COLUMN IF NOT EXISTS "show_voters" boolean DEFAULT false NOT NULL;
