import { cache } from "react";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { profiles } from "@/db/schema";
import { resolveAuthIdentity } from "@/lib/better-auth/identity";
import { USER_ID_HEADER, USER_EMAIL_HEADER, PROFILE_READY_COOKIE } from "@/lib/better-auth/middleware";

// Only `id`/`email` are used anywhere in this app — a minimal shape lets
// `getUser()` trust the identity middleware already verified (via request
// headers) instead of re-checking auth on every protected page.
export type AuthUser = { id: string; email?: string };

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username);
}

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return adminEmails().includes(email.toLowerCase());
}

/**
 * Invited creators: FoodLogin and a few others whose photo posts appear in the
 * public feed. Comma-separated emails in CREATOR_EMAILS; admins count too.
 * Everyone else keeps logging plain visits exactly as before.
 */
export function creatorEmails(): string[] {
  const list = (process.env.CREATOR_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set([...list, ...adminEmails()])];
}

export function isCreatorEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return creatorEmails().includes(email.toLowerCase());
}

export const getUser = cache(async (): Promise<AuthUser | null> => {
  const hdrs = await headers();
  const id = hdrs.get(USER_ID_HEADER);
  if (id) {
    return { id, email: hdrs.get(USER_EMAIL_HEADER) ?? undefined };
  }
  // Fallback for any request the proxy's matcher didn't cover.
  return resolveAuthIdentity(hdrs);
});

export async function requireUser(): Promise<AuthUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export const getProfile = cache(async (userId: string) => {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row ?? null;
});

export async function requireProfile() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (!profile) redirect("/onboarding/username");
  return { user, profile };
}

const PROFILE_READY_MAX_AGE = 60 * 60 * 24 * 365;

/** Soft hint for proxy — not a security check. */
export async function setProfileReadyCookie() {
  const jar = await cookies();
  jar.set(PROFILE_READY_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: PROFILE_READY_MAX_AGE,
  });
}

export async function clearProfileReadyCookie() {
  const jar = await cookies();
  jar.set(PROFILE_READY_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

async function isAdmin(user?: AuthUser | null): Promise<boolean> {
  const u = user === undefined ? await getUser() : user;
  return isAdminEmail(u?.email);
}

export async function canDelete(user?: AuthUser | null): Promise<boolean> {
  return isAdmin(user);
}

export async function canEdit(user?: AuthUser | null): Promise<boolean> {
  return isAdmin(user);
}

export async function requireAdminEmail(): Promise<AuthUser> {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) {
    throw new Error("Only admin emails can do that.");
  }
  return user;
}

const GUEST_COOKIE = "poll_voter";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuestVoterKey(value: string): boolean {
  return UUID_RE.test(value);
}

async function setGuestVoterCookie(key: string) {
  const jar = await cookies();
  jar.set(GUEST_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function getGuestVoterKey(): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value;
  if (existing && existing.length >= 8) return existing;
  return null;
}

export async function getOrCreateGuestVoterKey(): Promise<string> {
  const existing = await getGuestVoterKey();
  if (existing) return existing;
  const key = crypto.randomUUID();
  await setGuestVoterCookie(key);
  return key;
}

/**
 * Who owns a room. Rooms can be hosted by a signed-in user OR by an anonymous
 * guest identified by their `poll_voter` cookie — exactly one of the two, which
 * mirrors the `poll_rooms_host_one_of` CHECK constraint.
 */
export type RoomHost =
  | { userId: string; guestKey: null }
  | { userId: null; guestKey: string };

/**
 * Host identity for a *write* — creating, closing or deleting a room. Mints the
 * guest cookie when there isn't one, so a first-time visitor can host without
 * signing up. Only call from a Server Action or Route Handler; setting a cookie
 * during a page render throws.
 */
export async function requireRoomHost(): Promise<RoomHost> {
  const user = await getUser();
  if (user) return { userId: user.id, guestKey: null };
  return { userId: null, guestKey: await getOrCreateGuestVoterKey() };
}

/**
 * Host identity for a *read* — deciding whether to show host controls. Never
 * writes a cookie, so it's safe during render; returns null for a visitor who
 * has neither a session nor a guest key (they can't own anything yet).
 */
export async function getRoomHost(): Promise<RoomHost | null> {
  const user = await getUser();
  if (user) return { userId: user.id, guestKey: null };
  const guestKey = await getGuestVoterKey();
  return guestKey ? { userId: null, guestKey } : null;
}

/** Does `host` own `room`? Null-safe on both sides — never matches null-to-null. */
export function ownsRoom(
  room: { hostUserId: string | null; hostGuestKey: string | null },
  host: RoomHost | null,
): boolean {
  if (!host) return false;
  if (host.userId) return room.hostUserId === host.userId;
  return room.hostGuestKey === host.guestKey;
}

export async function resolveVoter(preferredGuestKey?: string | null): Promise<{
  voterKey: string;
  displayName: string;
  userId: string | null;
}> {
  const user = await getUser();
  if (user) {
    const profile = await getProfile(user.id);
    return {
      voterKey: user.id,
      displayName: profile?.displayName ?? profile?.username ?? user.email ?? "Member",
      userId: user.id,
    };
  }
  if (preferredGuestKey && isGuestVoterKey(preferredGuestKey)) {
    await setGuestVoterCookie(preferredGuestKey);
    return { voterKey: preferredGuestKey, displayName: "Guest", userId: null };
  }
  const voterKey = await getOrCreateGuestVoterKey();
  return { voterKey, displayName: "Guest", userId: null };
}
