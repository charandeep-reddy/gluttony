"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveAuthIdentity } from "@/lib/supabase/identity";
import { getProfile, setProfileReadyCookie, clearProfileReadyCookie } from "@/lib/auth";
import { claimUsernameCore } from "@/db/profile-actions";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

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

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: error.message };
  }

  const profile = data.user ? await getProfile(data.user.id) : null;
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

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message };
  }

  redirect("/onboarding/username");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearProfileReadyCookie();
  redirect("/login");
}

export async function claimUsername(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const supabase = await createClient();
  const identity = await resolveAuthIdentity(supabase);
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

