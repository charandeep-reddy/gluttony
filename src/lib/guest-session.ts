import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Server-issued guest identity.
 *
 * A guest is a random UUID the *server* mints and signs; the browser can hold
 * the token but cannot choose or alter the identity inside it. The raw id is
 * the credential for everything a guest owns (their votes and the rooms they
 * host), so it never leaves the server: anything shown to other people goes
 * through `voterAlias`.
 *
 * Node-only (`node:crypto`) — runs in the proxy (Node runtime in Next 16),
 * Server Actions and Route Handlers.
 */

export const GUEST_COOKIE = "poll_voter";
/** Proxy → render hand-off for a session minted on this very request. */
export const GUEST_HEADER = "x-guest-session";

export const GUEST_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  secure: process.env.NODE_ENV === "production",
} as const;

function mac(purpose: string, data: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set.");
  return createHmac("sha256", secret).update(`${purpose}\0${data}`).digest("base64url");
}

/** Mint a fresh guest session token: `<uuid>.<signature>`. */
export function mintGuestToken(): string {
  const id = randomUUID();
  return `${id}.${mac("guest-session", id)}`;
}

/** The guest id inside a token, or null when it is missing, forged or tampered with. */
export function readGuestToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const id = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(mac("guest-session", id));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return id;
}

/**
 * Public, per-room handle for a voter (guest or signed-in). Lets clients tell
 * voters apart and ignore their own echoes without ever seeing the account id
 * or guest id. Not reversible, and the same person gets a different alias in
 * every room, so it can't be correlated across rooms.
 */
export function voterAlias(voterKey: string, roomId: number): string {
  return mac("voter-alias", `${roomId}\0${voterKey}`).slice(0, 22);
}
