import { requireProfile, isAdminEmail } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { PathCrumbs } from "@/components/path-crumbs";
import { SettingsHashScroll } from "@/components/settings-hash-scroll";
import { SettingsNav } from "@/components/settings-nav";
import { logout } from "@/app/login/actions";
import { listMyCloseFriends, listMyGroups } from "./actions";
import { ProfileForm } from "./profile-form";
import { CloseFriendsSection } from "./close-friends";
import { GroupsSection } from "./groups";
import { DeleteAccountSection } from "./delete-account";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Settings — Gluttony" };

function SettingsDivider() {
  return <hr className="border-0 border-t border-border/60" />;
}

export default async function ProfilePage() {
  const { user, profile } = await requireProfile();
  const [groups, closeFriendsList] = await Promise.all([
    listMyGroups(user.id),
    listMyCloseFriends(user.id),
  ]);
  const admin = isAdminEmail(user.email);

  return (
    <main className="shell max-w-3xl">
      <SettingsHashScroll />
      <header className="mb-8">
        <PathCrumbs items={[{ label: "Settings" }]} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Settings</h1>
            <p className="lede mt-3 max-w-md">
              Your identity, who can see private notes, invite lists for rooms, and
              account controls.
            </p>
          </div>
          <Link
            href={profileHref(profile.username)}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            View public profile
          </Link>
        </div>
      </header>

      <div className="md:grid md:grid-cols-[10rem_minmax(0,1fr)] md:gap-10">
        <SettingsNav />
        <div className="space-y-12 min-w-0">
        <section id="identity" className="scroll-mt-24 space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Identity</h2>
            <p className="lede mt-2 max-w-md">
              How you appear in rooms and on your public journal.
            </p>
          </div>
          <ProfileForm username={profile.username} displayName={profile.displayName} />
        </section>

        <SettingsDivider />

        <section id="people" className="scroll-mt-24 space-y-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">People</h2>
            <p className="lede mt-2 max-w-md">
              Close friends gate private visits. Groups make inviting a crew to a room
              one tap.
            </p>
          </div>
          <CloseFriendsSection
            selfUsername={profile.username}
            friends={closeFriendsList.map((f) => ({
              username: f.username,
              displayName: f.displayName,
            }))}
          />
          <GroupsSection groups={groups} selfUsername={profile.username} />
        </section>

        <SettingsDivider />

        <section id="account" className="scroll-mt-24 space-y-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account</h2>
            <p className="lede mt-2 max-w-md">Signed-in email and session.</p>
          </div>
          <div className="tile flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="meta">Signed in as</p>
              <p className="mt-1 truncate font-medium">{user.email}</p>
              {admin ? (
                <p className="meta mt-1">Site admin</p>
              ) : null}
            </div>
            <form action={logout}>
              <Button type="submit" variant="outline" size="sm">
                Log out
              </Button>
            </form>
          </div>
        </section>

        <SettingsDivider />

        <DeleteAccountSection username={profile.username} />
        </div>
      </div>
    </main>
  );
}
