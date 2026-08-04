import Link from "next/link";
import { notFound } from "next/navigation";
import { getFollowing, getProfileByUsername } from "@/db/social";
import { profileHref, profileFollowersHref } from "@/lib/links";
import { PathCrumbs } from "@/components/path-crumbs";
import { PeopleList } from "../people-list";

type PageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Profile not found" };
  return { title: `Following · @${profile.username} — Gluttony` };
}

export default async function FollowingPage({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) notFound();

  const people = await getFollowing(profile.userId);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Taste", href: "/" },
            { label: `@${profile.username}`, href: profileHref(profile.username) },
            { label: "Following" },
          ]}
        />
        <p className="meta mb-2">Circle</p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Following
        </h1>
        <p className="lede mt-2 max-w-md">
          Palates @{profile.username} follows.{" "}
          <Link
            href={profileFollowersHref(profile.username)}
            className="text-primary hover:underline"
          >
            Followers
          </Link>
        </p>
      </header>

      <PeopleList
        people={people}
        emptyTitle="Not following anyone"
        emptyDescription="Search for a username and tap Follow taste — they’ll land here."
      />
    </main>
  );
}
