import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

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

export async function getUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function canDelete(user?: User | null): Promise<boolean> {
  const u = user === undefined ? await getUser() : user;
  return isAdminEmail(u?.email);
}

export async function requireAdminEmail(): Promise<User> {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) {
    throw new Error("Only admin emails can delete.");
  }
  return user;
}
