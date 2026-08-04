ALTER TABLE "poll_votes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "poll_options" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "poll_votes_public_read" ON "poll_votes";
--> statement-breakpoint
CREATE POLICY "poll_votes_public_read" ON "poll_votes" FOR SELECT USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS "poll_options_public_read" ON "poll_options";
--> statement-breakpoint
CREATE POLICY "poll_options_public_read" ON "poll_options" FOR SELECT USING (true);
--> statement-breakpoint
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE "poll_votes";
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE "poll_options";
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "poll_votes" REPLICA IDENTITY FULL;
