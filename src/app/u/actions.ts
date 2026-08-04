"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { follows, profiles } from "@/db/schema";
import { requireProfile } from "@/lib/auth";
import { trackEvent } from "@/lib/events";
import { profileHref } from "@/lib/links";

export type FollowActionState = { error?: string; ok?: boolean; following?: boolean };

export async function followUser(
  _prev: FollowActionState,
  formData: FormData,
): Promise<FollowActionState> {
  const { user, profile } = await requireProfile();
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();
  if (!username) return { error: "Missing username." };

  const [target] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, username))
    .limit(1);
  if (!target) return { error: "User not found." };
  if (target.userId === user.id) return { error: "You can’t follow yourself." };

  try {
    await db.insert(follows).values({
      followerUserId: user.id,
      followingUserId: target.userId,
    });
  } catch {
    // Already following — treat as success.
  }

  await trackEvent("follow", {
    userId: user.id,
    properties: { target: target.username, from: profile.username },
  });

  revalidatePath(profileHref(target.username));
  revalidatePath(profileHref(profile.username));
  revalidatePath(`${profileHref(target.username)}/followers`);
  revalidatePath(`${profileHref(profile.username)}/following`);
  revalidatePath("/");
  return { ok: true, following: true };
}

export async function unfollowUser(
  _prev: FollowActionState,
  formData: FormData,
): Promise<FollowActionState> {
  const { user, profile } = await requireProfile();
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();
  if (!username) return { error: "Missing username." };

  const [target] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, username))
    .limit(1);
  if (!target) return { error: "User not found." };

  await db
    .delete(follows)
    .where(
      and(eq(follows.followerUserId, user.id), eq(follows.followingUserId, target.userId)),
    );

  await trackEvent("unfollow", {
    userId: user.id,
    properties: { target: target.username },
  });

  revalidatePath(profileHref(target.username));
  revalidatePath(profileHref(profile.username));
  revalidatePath(`${profileHref(target.username)}/followers`);
  revalidatePath(`${profileHref(profile.username)}/following`);
  revalidatePath("/");
  return { ok: true, following: false };
}
