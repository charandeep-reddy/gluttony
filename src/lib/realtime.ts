import { createClient } from "@supabase/supabase-js";

/**
 * Server-side sender for the room-vote broadcast bus. Supabase Realtime stays
 * in place purely as a message bus after the DB/Auth move to Neon — broadcast
 * channels don't touch Postgres at all, so which database holds the actual
 * vote rows is irrelevant here.
 *
 * Stateless singleton (no cookies, no session) — anon key is sufficient,
 * `channel.send()` for broadcast doesn't need elevated privileges.
 */
let client: ReturnType<typeof createClient> | undefined;

function getClient() {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }
  return client;
}

export type VoteBroadcastPayload = {
  optionId: number | null;
  voterKey: string;
  displayName: string;
  action: "set" | "clear";
};

/**
 * Fire-and-forget: a vote already succeeded in Postgres by the time this is
 * called, so a broadcast failure must never surface as a vote failure —
 * matches src/lib/events.ts's trackEvent pattern.
 */
export async function sendVoteBroadcast(
  code: string,
  payload: VoteBroadcastPayload,
): Promise<void> {
  try {
    await getClient().channel(`room-${code}`).send({
      type: "broadcast",
      event: "vote",
      payload,
    });
  } catch {
    // best-effort — see doc comment above
  }
}
