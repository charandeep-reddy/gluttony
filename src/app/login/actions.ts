"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { auth } from "@/lib/neon-auth/server";
import { resolveAuthIdentity } from "@/lib/neon-auth/identity";
import { getProfile, setProfileReadyCookie, clearProfileReadyCookie } from "@/lib/auth";
import { claimUsernameCore } from "@/db/profile-actions";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

async function currentCookieHeader(): Promise<string> {
  const jar = await cookies();
  return jar.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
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

  const { data, error } = await auth.signIn.email({ email, password });

  if (error) {
    return { error: error.message ?? "Could not sign in." };
  }

  const userId = data?.user?.id;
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

  const { error } = await auth.signUp.email({ email, password, name: email });

  if (error) {
    return { error: error.message ?? "Could not sign up." };
  }

  redirect("/onboarding/username");
}

export async function logout() {
  await auth.signOut();
  await clearProfileReadyCookie();
  redirect("/login");
}

export async function claimUsername(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const identity = await resolveAuthIdentity(await currentCookieHeader());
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
