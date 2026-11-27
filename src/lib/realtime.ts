/**
 * Server-side sender for the room-vote broadcast bus.
 *
 * The bus is a standalone Socket.IO sidecar (`server/realtime.mjs`), not a
 * hosted service — Next posts to its private `/emit` endpoint and the sidecar
 * fans the message out to every socket in the room. Plain `fetch` rather than
 * a socket.io-client connection so each Next worker stays stateless (no
 * long-lived socket per pm2 instance to keep alive or reconnect).
 */

/** Internal origin of the sidecar — must not be publicly routable. */
const EMIT_URL = process.env.REALTIME_INTERNAL_URL || "http://127.0.0.1:3002";

export type VoteBroadcastPayload = {
  optionId: number | null;
  /** Per-room alias (see `voterAlias`) — never an account or guest id. */
  voterId: string;
  displayName: string;
  action: "set" | "clear";
};

/**
 * Fire-and-forget: a vote already succeeded in Postgres by the time this is
 * called, so a broadcast failure must never surface as a vote failure —
 * matches src/lib/events.ts's trackEvent pattern. The timeout matters here in
 * a way it didn't for the old SDK call: a hung sidecar must not pin a Node
 * socket open for the default fetch timeout.
 */
export async function sendVoteBroadcast(
  code: string,
  payload: VoteBroadcastPayload,
): Promise<void> {
  const secret = process.env.REALTIME_SECRET;
  if (!secret) return;

  try {
    await fetch(`${EMIT_URL}/emit`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-realtime-secret": secret,
      },
      body: JSON.stringify({ code, payload }),
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
  } catch {
    // best-effort — see doc comment above
  }
}
