import { requireProfile } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { PathCrumbs } from "@/components/path-crumbs";
import { listMyCloseFriends, listMyGroups } from "./actions";
import { ProfileForm } from "./profile-form";
import { CloseFriendsSection } from "./close-friends";
import { GroupsSection } from "./groups";
import { DeleteAccountSection } from "./delete-account";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Profile — Gluttony" };

export default async function ProfilePage() {
  const { user, profile } = await requireProfile();
  const [groups, closeFriendsList] = await Promise.all([
    listMyGroups(user.id),
    listMyCloseFriends(user.id),
  ]);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs items={[{ label: "Profile" }]} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Profile</h1>
            <p className="lede mt-3 max-w-md">
              Update how you show up, curate Close friends for private notes, and keep
              invite groups ready for rooms.
            </p>
          </div>
          <Link
            href={profileHref(profile.username)}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Public journal
          </Link>
        </div>
      </header>

      <div className="space-y-12">
        <section className="space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Identity</h2>
          <ProfileForm username={profile.username} displayName={profile.displayName} />
        </section>

        <CloseFriendsSection
          selfUsername={profile.username}
          friends={closeFriendsList.map((f) => ({
            username: f.username,
            displayName: f.displayName,
          }))}
        />

        <GroupsSection groups={groups} selfUsername={profile.username} />

        <DeleteAccountSection username={profile.username} />
      </div>
    </main>
  );
}
