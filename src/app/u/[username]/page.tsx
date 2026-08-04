import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser, getProfile } from "@/lib/auth";
import {
  countPublicVisitsByUser,
  countVisibleProfileVisits,
  getFollowerCount,
  getFollowingCount,
  getProfileByUsername,
  getProfileVisits,
  isFollowing,
} from "@/db/social";
import { profileHref, visitHref } from "@/lib/links";
import { Rating } from "@/components/rating";
import { EmptyState } from "@/components/empty-state";
import { PathCrumbs } from "@/components/path-crumbs";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FollowButton } from "../follow-button";

type PageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Profile not found" };
  return {
    title: `${profile.displayName} (@${profile.username}) — Gluttony`,
    description: `Food journal for @${profile.username}`,
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) notFound();

  const viewer = await getUser();
  const viewerProfile = viewer ? await getProfile(viewer.id) : null;
  const isOwner = viewer?.id === profile.userId;
  const viewerFollows =
    viewer && !isOwner ? await isFollowing(viewer.id, profile.userId) : false;

  const [visits, followers, following, publicCount, visibleCount] = await Promise.all([
    getProfileVisits({
      profileUserId: profile.userId,
      viewerUserId: viewer?.id ?? null,
      viewerFollows,
    }),
    getFollowerCount(profile.userId),
    getFollowingCount(profile.userId),
    countPublicVisitsByUser(profile.userId),
    countVisibleProfileVisits({
      profileUserId: profile.userId,
      viewerUserId: viewer?.id ?? null,
      viewerFollows,
    }),
  ]);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Taste", href: "/" },
            { label: `@${profile.username}` },
          ]}
        />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="meta mb-2">Food memory</p>
            <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
              {profile.displayName}
            </h1>
            <p className="mt-2 text-muted-foreground">@{profile.username}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="chip">{publicCount} public</span>
              <span className="chip">{followers} followers</span>
              <span className="chip">{following} following</span>
              {profile.isPro && <span className="chip-accent">Pro</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isOwner ? (
              <Link href="/profile" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                Edit profile
              </Link>
            ) : viewerProfile ? (
              <FollowButton username={profile.username} initiallyFollowing={viewerFollows} />
            ) : viewer ? (
              <Link
                href="/onboarding/username"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Claim username to follow
              </Link>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(profileHref(profile.username))}`}
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Sign in to follow
              </Link>
            )}
          </div>
        </div>
        <p className="lede mt-4 max-w-md">
          Short notes from tables they trust. Follow their palate — not a feed.
        </p>
      </header>

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Visits</h2>
          <span className="chip">{visibleCount}</span>
        </div>

        {visits.length === 0 ? (
          <EmptyState
            title={isOwner ? "No visits yet" : "Nothing visible here"}
            description={
              isOwner
                ? "Log a meal after you leave the table."
                : "This journal is private or empty."
            }
            action={
              isOwner
                ? { href: "/admin/visit/new", label: "Log a visit" }
                : undefined
            }
          />
        ) : (
          <ul className="space-y-3">
            {visits.map(({ visit, place, city }) => {
              const dateLabel = visit.date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
              return (
                <li key={visit.id}>
                  <Link
                    href={visitHref(city.slug, place.slug, visit.id)}
                    className="tile tile-lift flex items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-lg font-semibold">{place.name}</p>
                      <p className="meta mt-1 truncate">
                        {city.name} · {dateLabel}
                        {visit.visibility !== "public" && ` · ${visit.visibility}`}
                      </p>
                      {visit.review && (
                        <p className="mt-2 line-clamp-2 text-sm text-foreground/80">{visit.review}</p>
                      )}
                    </div>
                    <Rating value={visit.rating} size="compact" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isOwner && (
        <p className="mt-8 text-sm text-muted-foreground">
          Places live in the shared catalog.{" "}
          <Link href="/places" className="text-primary hover:underline">
            Browse places
          </Link>{" "}
          or{" "}
          <Link href="/admin/visit/new" className="text-primary hover:underline">
            log a visit
          </Link>
          .
        </p>
      )}
    </main>
  );
}
