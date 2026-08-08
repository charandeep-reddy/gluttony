/**
 * Standalone Socket.IO server for room-vote broadcast — the replacement for
 * the old Supabase Realtime channel.
 *
 * Why a separate process instead of a custom Next server: `gluttony` runs as a
 * 2-instance pm2 cluster, and Socket.IO's long-polling upgrade handshake needs
 * every request from a connection to reach the same process. Hosting the
 * Socket.IO server inside Next would therefore require sticky sessions plus a
 * Redis adapter to fan out across workers. A single-instance sidecar needs
 * neither: all sockets for a room land in one process, and its in-memory room
 * registry is the whole state.
 *
 * Two ways messages get in:
 *   - socket `vote` events from browsers (the pre-round-trip optimistic ping)
 *   - POST /emit from the Next app (server-authoritative, after the DB write)
 * Both are relayed to everyone else in `room-${code}`.
 *
 * Run: node server/realtime.mjs   (pm2: `realtime` app in ecosystem.config.js)
 */
import { createServer } from "node:http";
import { Server } from "socket.io";

const PORT = Number(process.env.REALTIME_PORT || 3002);
const SECRET = process.env.REALTIME_SECRET;
/** Comma-separated list; "*" disables the origin check (dev only). */
const ORIGINS = (process.env.REALTIME_ALLOWED_ORIGINS || "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (!SECRET) {
  console.error("REALTIME_SECRET is not set — refusing to start.");
  process.exit(1);
}

/** Room codes are `[a-z0-9]{8}` (see roomCode() in src/db/rooms.ts). */
const CODE_RE = /^[a-z0-9]{8}$/;

function isValidPayload(p) {
  if (!p || typeof p !== "object") return false;
  if (typeof p.voterKey !== "string" || !p.voterKey || p.voterKey.length > 128) return false;
  if (typeof p.displayName !== "string" || p.displayName.length > 128) return false;
  if (p.action !== "set" && p.action !== "clear") return false;
  if (p.optionId !== null && !Number.isInteger(p.optionId)) return false;
  return true;
}

const httpServer = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, clients: io.engine.clientsCount }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/emit") {
    // Shared-secret gate: this endpoint can spoof any voter, so it must never
    // be reachable from a browser. Keep the port private (localhost / firewall)
    // and don't proxy /emit through Caddy.
    if (req.headers["x-realtime-secret"] !== SECRET) {
      res.writeHead(401).end();
      return;
    }
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8192) req.destroy();
    });
    req.on("end", () => {
      try {
        const { code, payload } = JSON.parse(body);
        if (!CODE_RE.test(code ?? "") || !isValidPayload(payload)) {
          res.writeHead(400).end();
          return;
        }
        io.to(`room-${code}`).emit("vote", payload);
        res.writeHead(204).end();
      } catch {
        res.writeHead(400).end();
      }
    });
    return;
  }

  res.writeHead(404).end();
});

const io = new Server(httpServer, {
  path: "/socket.io",
  serveClient: false,
  cors: { origin: ORIGINS.includes("*") ? true : ORIGINS },
  // Defaults (25s interval / 20s timeout) mean a socket killed silently — a
  // phone moving from wifi to cellular, a suspended PWA — can look alive for
  // ~45s, during which the client cheerfully emits votes into a dead pipe and
  // receives none. Voting sessions last a couple of minutes, so that window is
  // most of the session. 10s/10s bounds the blind spot to ~20s at a cost of
  // one tiny frame per socket per 10s.
  pingInterval: 10_000,
  pingTimeout: 10_000,
});

io.on("connection", (socket) => {
  // A socket only ever watches one room — the board page it was opened from.
  const code = socket.handshake.auth?.code ?? socket.handshake.query?.code;
  if (!CODE_RE.test(typeof code === "string" ? code : "")) {
    socket.disconnect(true);
    return;
  }
  const room = `room-${code}`;
  void socket.join(room);

  // Liveness probe for app resume. A suspended phone often wakes holding a
  // half-open socket that still reports `connected` — this lets the client
  // find out in one round trip instead of waiting for the ping timeout, and
  // lets it keep a socket that turns out to be healthy.
  socket.on("probe", (ack) => {
    if (typeof ack === "function") ack();
  });

  socket.on("vote", (payload) => {
    // Pure relay, exactly like the old Supabase broadcast channel: rooms are
    // guest-open, so this carries no authority. The authoritative copy is the
    // POST /emit that follows the DB write; clients dedupe by voterKey.
    if (!isValidPayload(payload)) return;
    socket.to(room).emit("vote", payload);
  });
});

httpServer.listen(PORT, () => {
  console.log(`realtime: listening on :${PORT}`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    io.close(() => httpServer.close(() => process.exit(0)));
  });
}
