"use server";

import { requireProfile } from "@/lib/auth";
import { followUserCore, unfollowUserCore, type FollowResult } from "@/db/social";

export type FollowActionState = FollowResult;

export async function followUser(
  _prev: FollowActionState,
  formData: FormData,
): Promise<FollowActionState> {
  const { user, profile } = await requireProfile();
  const username = String(formData.get("username") ?? "");
  return followUserCore(user.id, profile.username, username);
}

export async function unfollowUser(
  _prev: FollowActionState,
  formData: FormData,
): Promise<FollowActionState> {
  const { user, profile } = await requireProfile();
  const username = String(formData.get("username") ?? "");
  return unfollowUserCore(user.id, profile.username, username);
}
