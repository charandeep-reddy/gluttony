"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireProfile, requireUser, clearProfileReadyCookie } from "@/lib/auth";
import { auth } from "@/lib/better-auth/server";
import {
  addCloseFriendCore,
  createGroupCore,
  deleteGroupCore,
  deleteMyAccountCore,
  listMyGroupsCore,
  removeCloseFriendCore,
  updateGroupCore,
  updateProfileCore,
  listCloseFriends,
  type CloseFriendActionResult,
  type InviteGroupSummary,
  type ProfileActionResult,
} from "@/db/profile-actions";

export type ProfileActionState = ProfileActionResult;
export type CloseFriendActionState = CloseFriendActionResult;

export async function listMyGroups(): Promise<InviteGroupSummary[]> {
  const { id: userId } = await requireUser();
  return listMyGroupsCore(userId);
}

export async function listMyCloseFriends() {
  const { id: userId } = await requireUser();
  return listCloseFriends(userId);
}

export async function updateProfile(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  return updateProfileCore(
    user.id,
    profile.username,
    String(formData.get("username") ?? ""),
    String(formData.get("displayName") ?? ""),
  );
}

export async function addCloseFriend(
  _prev: CloseFriendActionState,
  formData: FormData,
): Promise<CloseFriendActionState> {
  const { user, profile } = await requireProfile();
  return addCloseFriendCore(user.id, profile.username, String(formData.get("username") ?? ""));
}

export async function removeCloseFriend(
  _prev: CloseFriendActionState,
  formData: FormData,
): Promise<CloseFriendActionState> {
  const { user, profile } = await requireProfile();
  return removeCloseFriendCore(user.id, profile.username, String(formData.get("username") ?? ""));
}

export async function createGroup(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  return createGroupCore(
    user.id,
    profile.username,
    String(formData.get("name") ?? ""),
    String(formData.get("members") ?? ""),
  );
}

export async function updateGroup(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  return updateGroupCore(
    user.id,
    profile.username,
    Number(formData.get("groupId")),
    String(formData.get("name") ?? ""),
    String(formData.get("members") ?? ""),
  );
}

export async function deleteGroup(formData: FormData) {
  const { user } = await requireProfile();
  await deleteGroupCore(user.id, Number(formData.get("groupId")));
}

export async function deleteMyAccount(formData: FormData): Promise<void> {
  const user = await requireUser();
  const confirm = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (confirm !== "delete") {
    throw new Error('Type "delete" to confirm account deletion.');
  }

  // Sign out first, while the session still exists to invalidate — the
  // account delete below removes the Better Auth user (and its session rows)
  // directly, so a signOut() call after that would have nothing left to act on.
  await auth.api.signOut({ headers: await headers() });
  await deleteMyAccountCore(user.id);
  await clearProfileReadyCookie();
  redirect("/login");
}
