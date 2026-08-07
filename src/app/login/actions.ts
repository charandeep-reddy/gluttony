"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/better-auth/server";
import { resolveAuthIdentity } from "@/lib/better-auth/identity";
import { getProfile, setProfileReadyCookie, clearProfileReadyCookie } from "@/lib/auth";
import { claimUsernameCore } from "@/db/profile-actions";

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

  try {
    await auth.api.signUpEmail({
      body: { email, password, name: email },
      headers: await headers(),
    });
  } catch (err) {
    return { error: authErrorMessage(err, "Could not sign up.") };
  }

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
