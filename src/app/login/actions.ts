"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { profiles } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";
import { resolveAuthIdentity } from "@/lib/supabase/identity";
import { getProfile, isValidUsername, normalizeUsername, setProfileReadyCookie, clearProfileReadyCookie } from "@/lib/auth";
import { trackEvent } from "@/lib/events";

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

  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const displayName = String(formData.get("displayName") ?? "").trim() || username;

  if (!isValidUsername(username)) {
    return {
      fieldErrors: { username: "Username must be 3–20 chars: a–z, 0–9, underscore." },
    };
  }

  const existing = await getProfile(identity.id);
  if (existing) {
    await setProfileReadyCookie();
    redirect("/rooms");
  }

  try {
    await db.insert(profiles).values({
      userId: identity.id,
      username,
      displayName,
    });
  } catch {
    return { fieldErrors: { username: "That username is taken." } };
  }

  await setProfileReadyCookie();
  await trackEvent("signup_claimed", {
    userId: identity.id,
    properties: { username },
  });
  redirect("/rooms");
}

