import { cache } from "react";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { profiles } from "@/db/schema";
import { resolveAuthIdentity } from "@/lib/neon-auth/identity";
import { USER_ID_HEADER, USER_EMAIL_HEADER, PROFILE_READY_COOKIE } from "@/lib/neon-auth/middleware";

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

export const getUser = cache(async (): Promise<AuthUser | null> => {
  const hdrs = await headers();
  const id = hdrs.get(USER_ID_HEADER);
  if (id) {
    return { id, email: hdrs.get(USER_EMAIL_HEADER) ?? undefined };
  }
  // Fallback for any request middleware's matcher didn't cover.
  const jar = await cookies();
  const cookieHeader = jar.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  return resolveAuthIdentity(cookieHeader);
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
