"use client";

import { io, type Socket } from "socket.io-client";

export type VoteBroadcastPayload = {
  optionId: number | null;
  voterKey: string;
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
    transports: ["websocket", "polling"],
  });
}
