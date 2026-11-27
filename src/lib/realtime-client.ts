"use client";

import { io, type Socket } from "socket.io-client";

export type VoteBroadcastPayload = {
  optionId: number | null;
  /** Per-room alias — never an account or guest id. */
  voterId: string;
  displayName: string;
  action: "set" | "clear";
};

/**
 * Browser connection to the room-vote bus (`server/realtime.mjs`).
 *
 * Empty `NEXT_PUBLIC_REALTIME_URL` means same-origin — in production Caddy
 * proxies `/socket.io` to the sidecar, so the socket rides the app's own
 * origin and no CORS is involved. Dev points it at the sidecar's port directly.
 *
 * The room code travels in `auth` (not a subscribe message) because the server
 * joins the socket to its room during the connection handshake — that way a
 * reconnect re-joins automatically with no client round trip.
 */
export function connectRoomSocket(code: string): Socket {
  const url = process.env.NEXT_PUBLIC_REALTIME_URL || undefined;
  return io(url ?? "/", {
    path: "/socket.io",
    auth: { code },
    // WebSocket first, not Socket.IO's default polling-then-upgrade: opening
    // on polling costs an extra handshake before the upgrade even starts
    // (measured ~170ms slower to `connect` on a 180ms-RTT link). Polling stays
    // as the fallback for networks that block WebSocket outright.
    transports: ["websocket", "polling"],
    // A dropped socket during a live poll should come back in a blink; the 1s
    // default backoff is tuned for long-lived dashboards, not a two-minute
    // vote. Randomization still spreads a server restart's reconnect stampede.
    reconnectionDelay: 300,
    reconnectionDelayMax: 3000,
  });
}

/** Round trip below which a resumed socket is considered healthy. ~5x a typical RTT. */
const PROBE_TIMEOUT_MS = 1000;

/**
 * Verify a socket that *claims* to be connected actually is, and re-dial if it
 * isn't. Phones wake from suspend holding half-open TCP connections that report
 * `connected: true` and silently swallow everything sent through them.
 *
 * The naive fix — reconnect on every resume — costs a full handshake (~1s on a
 * 180ms-RTT link) every time the user glances at a notification, and the socket
 * is usually fine. One probe round trip separates the two cases.
 */
export function reviveRoomSocket(socket: Socket): void {
  if (!socket.connected) {
    socket.connect();
    return;
  }
  socket.timeout(PROBE_TIMEOUT_MS).emit("probe", (err: Error | null) => {
    if (!err) return;
    socket.disconnect().connect();
  });
}
