"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  closeFriends,
  inviteGroupMembers,
  inviteGroups,
  pollMembers,
  pollRooms,
  pollVotes,
  profiles,
} from "@/db/schema";
import {
  isValidUsername,
  normalizeUsername,
  requireProfile,
  requireUser,
  clearProfileReadyCookie,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listCloseFriends } from "@/db/social";
import { profileHref } from "@/lib/links";

export type ProfileActionState = {
  error?: string;
  ok?: boolean;
  fieldErrors?: Record<string, string>;
};

export type CloseFriendActionState = {
  error?: string;
  ok?: boolean;
  member?: { username: string; displayName: string };
  removedUsername?: string;
};

export type InviteGroupSummary = {
  id: number;
  name: string;
  members: { username: string; displayName: string }[];
};

function parseInviteUsernames(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[\s,]+/)
        .map(normalizeUsername)
        .filter(Boolean),
    ),
  ];
}

export async function listMyGroups(userId: string): Promise<InviteGroupSummary[]> {
  const groups = await db
    .select()
    .from(inviteGroups)
    .where(eq(inviteGroups.ownerUserId, userId))
    .orderBy(asc(inviteGroups.name));

  if (groups.length === 0) return [];

  const groupIds = groups.map((g) => g.id);
  const rows = await db
    .select({
      groupId: inviteGroupMembers.groupId,
      username: profiles.username,
      displayName: profiles.displayName,
    })
    .from(inviteGroupMembers)
    .innerJoin(profiles, eq(inviteGroupMembers.memberUserId, profiles.userId))
    .where(inArray(inviteGroupMembers.groupId, groupIds))
    .orderBy(asc(profiles.username));

  const byGroup = new Map<number, { username: string; displayName: string }[]>();
  for (const row of rows) {
    const list = byGroup.get(row.groupId) ?? [];
    list.push({ username: row.username, displayName: row.displayName });
    byGroup.set(row.groupId, list);
  }

  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    members: byGroup.get(g.id) ?? [],
  }));
}

export async function updateProfile(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const displayName =
    String(formData.get("displayName") ?? "").trim() || username;

  if (!isValidUsername(username)) {
    return {
      fieldErrors: { username: "Username must be 3–20 chars: a–z, 0–9, underscore." },
    };
  }
  if (displayName.length > 40) {
    return { fieldErrors: { displayName: "Display name must be 40 characters or fewer." } };
  }

  if (username !== profile.username) {
    const [taken] = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(eq(profiles.username, username), ne(profiles.userId, user.id)))
      .limit(1);
    if (taken) return { fieldErrors: { username: "That username is taken." } };
  }

  try {
    await db
      .update(profiles)
      .set({ username, displayName })
      .where(eq(profiles.userId, user.id));
  } catch {
    return { fieldErrors: { username: "That username is taken." } };
  }

  revalidatePath("/profile");
  revalidatePath("/rooms");
  return { ok: true };
}

async function resolveMemberUserIds(
  usernames: string[],
  ownerUserId: string,
  ownerUsername: string,
): Promise<{ userIds: string[]; error?: string }> {
  const filtered = usernames.filter((u) => u !== ownerUsername);
  if (filtered.length === 0) {
    return { userIds: [], error: "Add at least one username." };
  }

  const found = await db
    .select({ userId: profiles.userId, username: profiles.username })
    .from(profiles)
    .where(inArray(profiles.username, filtered));

  if (found.length === 0) {
    return { userIds: [], error: "No matching usernames found." };
  }

  return {
    userIds: found
      .map((r) => r.userId)
      .filter((id) => id !== ownerUserId),
  };
}

export async function listMyCloseFriends(userId: string) {
  return listCloseFriends(userId);
}

function revalidateCloseFriends(ownerUsername: string) {
  revalidatePath("/profile");
  revalidatePath("/");
  revalidatePath("/rooms/new");
  revalidatePath(profileHref(ownerUsername));
}

export async function addCloseFriend(
  _prev: CloseFriendActionState,
  formData: FormData,
): Promise<CloseFriendActionState> {
  const { user, profile } = await requireProfile();
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  if (!username) return { error: "Pick a username." };
  if (username === profile.username) {
    return { error: "You can’t add yourself." };
  }

  const [target] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, username))
    .limit(1);
  if (!target) return { error: "No user with that username." };

  try {
    await db
      .insert(closeFriends)
      .values({
        ownerUserId: user.id,
        friendUserId: target.userId,
      })
      .onConflictDoNothing();
  } catch {
    return { error: "Could not add close friend." };
  }

  revalidateCloseFriends(profile.username);
  return {
    ok: true,
    member: {
      username: target.username,
      displayName: target.displayName,
    },
  };
}

export async function removeCloseFriend(
  _prev: CloseFriendActionState,
  formData: FormData,
): Promise<CloseFriendActionState> {
  const { user, profile } = await requireProfile();
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  if (!username) return { error: "Missing username." };

  const [target] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, username))
    .limit(1);
  if (!target) return { error: "No user with that username." };

  await db
    .delete(closeFriends)
    .where(
      and(
        eq(closeFriends.ownerUserId, user.id),
        eq(closeFriends.friendUserId, target.userId),
      ),
    );

  revalidateCloseFriends(profile.username);
  return { ok: true, removedUsername: target.username };
}

export async function createGroup(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  const name = String(formData.get("name") ?? "").trim();
  const usernames = parseInviteUsernames(String(formData.get("members") ?? ""));

  if (!name || name.length > 40) {
    return { error: "Group name must be 1–40 characters." };
  }

  const { userIds, error } = await resolveMemberUserIds(
    usernames,
    user.id,
    profile.username,
  );
  if (error) return { error };

  try {
    const [group] = await db
      .insert(inviteGroups)
      .values({ ownerUserId: user.id, name })
      .returning();

    await db.insert(inviteGroupMembers).values(
      userIds.map((memberUserId) => ({
        groupId: group.id,
        memberUserId,
      })),
    );
  } catch {
    return { error: "You already have a group with that name." };
  }

  revalidatePath("/profile");
  revalidatePath("/rooms/new");
  return { ok: true };
}

export async function updateGroup(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user, profile } = await requireProfile();
  const groupId = Number(formData.get("groupId"));
  const name = String(formData.get("name") ?? "").trim();
  const usernames = parseInviteUsernames(String(formData.get("members") ?? ""));

  if (!Number.isInteger(groupId) || groupId <= 0) {
    return { error: "Invalid group." };
  }
  if (!name || name.length > 40) {
    return { error: "Group name must be 1–40 characters." };
  }

  const [group] = await db
    .select()
    .from(inviteGroups)
    .where(and(eq(inviteGroups.id, groupId), eq(inviteGroups.ownerUserId, user.id)))
    .limit(1);
  if (!group) return { error: "Group not found." };

  const { userIds, error } = await resolveMemberUserIds(
    usernames,
    user.id,
    profile.username,
  );
  if (error) return { error };

  try {
    await db
      .update(inviteGroups)
      .set({ name })
      .where(eq(inviteGroups.id, groupId));

    await db
      .delete(inviteGroupMembers)
      .where(eq(inviteGroupMembers.groupId, groupId));

    await db.insert(inviteGroupMembers).values(
      userIds.map((memberUserId) => ({
        groupId,
        memberUserId,
      })),
    );
  } catch {
    return { error: "You already have a group with that name." };
  }

  revalidatePath("/profile");
  revalidatePath("/rooms/new");
  return { ok: true };
}

export async function deleteGroup(formData: FormData) {
  const { user } = await requireProfile();
  const groupId = Number(formData.get("groupId"));
  if (!Number.isInteger(groupId) || groupId <= 0) {
    throw new Error("Invalid group.");
  }

  await db
    .delete(inviteGroups)
    .where(and(eq(inviteGroups.id, groupId), eq(inviteGroups.ownerUserId, user.id)));

  revalidatePath("/profile");
  revalidatePath("/rooms/new");
}

/**
 * Hard-delete the signed-in account:
 * votes → memberships → hosted rooms → profile (invite groups cascade) → Auth user.
 * Journal content (cities/places/visits) is not owned per-user and is left alone.
 */
export async function deleteMyAccount(formData: FormData): Promise<void> {
  const user = await requireUser();
  const confirm = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (confirm !== "delete") {
    throw new Error('Type "delete" to confirm account deletion.');
  }

  const userId = user.id;

  await db.delete(pollVotes).where(eq(pollVotes.voterKey, userId));
  await db.delete(pollMembers).where(eq(pollMembers.userId, userId));
  await db.delete(pollRooms).where(eq(pollRooms.hostUserId, userId));
  await db.delete(profiles).where(eq(profiles.userId, userId));

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(error.message || "Failed to delete auth user.");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearProfileReadyCookie();
  redirect("/login");
}
