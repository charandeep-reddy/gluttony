"use server";

import { redirect } from "next/navigation";
import { eq, ilike } from "drizzle-orm";
import { db } from "@/db/client";
import { profiles } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";
import { getProfile, isValidUsername, normalizeUsername } from "@/lib/auth";

export type AuthState = { error?: string };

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
  redirect(next.startsWith("/") ? next : "/rooms");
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
  redirect("/login");
}

export async function claimUsername(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const displayName = String(formData.get("displayName") ?? "").trim() || username;

  if (!isValidUsername(username)) {
    return { error: "Username must be 3–20 chars: a–z, 0–9, underscore." };
  }

  const existing = await getProfile(user.id);
  if (existing) redirect("/rooms");

  try {
    await db.insert(profiles).values({
      userId: user.id,
      username,
      displayName,
    });
  } catch {
    return { error: "That username is taken." };
  }

  redirect("/rooms");
}

export async function searchUsernames(query: string) {
  const q = normalizeUsername(query);
  if (q.length < 2) return [] as { username: string; displayName: string }[];

  return db
    .select({
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(ilike(profiles.username, `${q}%`))
    .limit(8);
}
