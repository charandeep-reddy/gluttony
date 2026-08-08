"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/better-auth/server";
import { resolveAuthIdentity } from "@/lib/better-auth/identity";
import {
  getGuestVoterKey,
  getProfile,
  setProfileReadyCookie,
  clearProfileReadyCookie,
} from "@/lib/auth";
import { claimUsernameCore } from "@/db/profile-actions";
import { claimGuestRooms } from "@/db/rooms";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

/**
 * Better Auth's server API throws `APIError` for expected auth failures
 * (bad credentials, duplicate email) — turn those into form state and let
 * anything else (including Next's redirect signal) propagate.
 */
function authErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof APIError) return err.body?.message ?? fallback;
  throw err;
}

/**
 * Hand over rooms this browser hosted as a guest. Someone who started a room
 * from a shared link and then signed up expects to still own it — without this
 * the room silently becomes unmanageable the moment they get an account.
 */
async function claimGuestWork(userId: string) {
  const guestKey = await getGuestVoterKey();
  if (!guestKey) return;
  try {
    await claimGuestRooms(userId, guestKey);
  } catch (err) {
    // Never block sign-in on this — the rooms stay guest-hosted and still work
    // from their share links.
    console.error("[rooms] guest room claim failed:", err);
  }
}

export async function login(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/rooms");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  let userId: string | undefined;
  try {
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
    userId = result.user?.id;
  } catch (err) {
    return { error: authErrorMessage(err, "Could not sign in.") };
  }

  if (userId) await claimGuestWork(userId);

  const profile = userId ? await getProfile(userId) : null;
  if (!profile) redirect("/onboarding/username");
  await setProfileReadyCookie();
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/rooms");
}

export async function signup(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  let newUserId: string | undefined;
  try {
    const result = await auth.api.signUpEmail({
      body: { email, password, name: email },
      headers: await headers(),
    });
    newUserId = result.user?.id;
  } catch (err) {
    return { error: authErrorMessage(err, "Could not sign up.") };
  }

  if (newUserId) await claimGuestWork(newUserId);

  redirect("/onboarding/username");
}

export async function logout() {
  await auth.api.signOut({ headers: await headers() });
  await clearProfileReadyCookie();
  redirect("/login");
}

export async function claimUsername(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const identity = await resolveAuthIdentity(await headers());
  if (!identity) redirect("/login");

  const existing = await getProfile(identity.id);
  if (existing) {
    await setProfileReadyCookie();
    redirect("/rooms");
  }

  const result = await claimUsernameCore(
    identity.id,
    String(formData.get("username") ?? ""),
    String(formData.get("displayName") ?? ""),
  );
  if (result.error || result.fieldErrors) return result;

  await setProfileReadyCookie();
  redirect("/rooms");
}
