import { requireProfile } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { PathCrumbs } from "@/components/path-crumbs";
import { listMyGroups } from "./actions";
import { ProfileForm } from "./profile-form";
import { GroupsSection } from "./groups";
import { DeleteAccountSection } from "./delete-account";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Profile — Gluttony" };

export default async function ProfilePage() {
  const { user, profile } = await requireProfile();
  const groups = await listMyGroups(user.id);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs items={[{ label: "Profile" }]} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Profile</h1>
            <p className="lede mt-3 max-w-md">
              Update how you show up, and keep invite groups ready for rooms.
            </p>
          </div>
          <Link
            href={profileHref(profile.username)}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Public journal
          </Link>
        </div>
        {profile.isPro && (
          <p className="mt-4">
            <span className="chip-accent">Pro</span>
            <span className="ml-2 text-sm text-muted-foreground">
              Private visits and 4★ Pick are unlocked.
            </span>
          </p>
        )}
      </header>

      <div className="space-y-12">
        <section className="space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Identity</h2>
          <ProfileForm username={profile.username} displayName={profile.displayName} />
        </section>

        <GroupsSection groups={groups} selfUsername={profile.username} />

        {!profile.isPro && (
          <section className="tile space-y-2 p-5">
            <h2 className="text-xl font-semibold">Pro</h2>
            <p className="text-sm text-muted-foreground">
              Free forever: log visits, rooms, guest voting, public and circle visibility.
              Pro unlocks private visits and spinning only your 4★+ places. Payments aren’t
              live yet — ask an admin for a Pro grant.
            </p>
          </section>
        )}

        <DeleteAccountSection username={profile.username} />
      </div>
    </main>
  );
}
