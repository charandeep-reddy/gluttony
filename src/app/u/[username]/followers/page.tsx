import Link from "next/link";
import { notFound } from "next/navigation";
import { getFollowers, getProfileByUsername } from "@/db/social";
import { profileHref, profileFollowingHref } from "@/lib/links";
import { PathCrumbs } from "@/components/path-crumbs";
import { PeopleList } from "../people-list";

type PageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Profile not found" };
  return { title: `Followers · @${profile.username} — Gluttony` };
}

export default async function FollowersPage({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) notFound();

  const people = await getFollowers(profile.userId);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Taste", href: "/" },
            { label: `@${profile.username}`, href: profileHref(profile.username) },
            { label: "Followers" },
          ]}
        />
        <p className="meta mb-2">Circle</p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Followers
        </h1>
        <p className="lede mt-2 max-w-md">
          People who follow @{profile.username}.{" "}
          <Link
            href={profileFollowingHref(profile.username)}
            className="text-primary hover:underline"
          >
            Following
          </Link>
        </p>
      </header>

      <PeopleList
        people={people}
        emptyTitle="No followers yet"
        emptyDescription="When someone follows this palate, they’ll show up here."
      />
    </main>
  );
}
