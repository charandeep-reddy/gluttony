"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { followUser, unfollowUser } from "./actions";
import { CopyProfileLink } from "./copy-profile-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import {
  profileFollowersHref,
  profileFollowingHref,
  profileHref,
} from "@/lib/links";
import { cn } from "@/lib/utils";

type FollowState = {
  following: boolean;
  followers: number;
};

export function ProfileHero({
  username,
  displayName,
  publicCount,
  initialFollowers,
  followingCount,
  isOwner,
  canFollow,
  initiallyFollowing,
  viewerNeedsUsername,
  signedOut,
}: {
  username: string;
  displayName: string;
  publicCount: number;
  initialFollowers: number;
  followingCount: number;
  isOwner: boolean;
  canFollow: boolean;
  initiallyFollowing: boolean;
  viewerNeedsUsername: boolean;
  signedOut: boolean;
}) {
  const [following, setFollowing] = useState(initiallyFollowing);
  const [followers, setFollowers] = useState(initialFollowers);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFollowing(initiallyFollowing);
    setFollowers(initialFollowers);
  }, [initiallyFollowing, initialFollowers]);

  const [optimistic, setOptimistic] = useOptimistic(
    { following, followers } satisfies FollowState,
    (current: FollowState, nextFollowing: boolean): FollowState => {
      if (nextFollowing === current.following) return current;
      return {
        following: nextFollowing,
        followers: Math.max(0, current.followers + (nextFollowing ? 1 : -1)),
      };
    },
  );

  const toggle = () => {
    if (!canFollow || pending) return;
    const next = !optimistic.following;
    startTransition(async () => {
      setOptimistic(next);
      setError(null);
      const fd = new FormData();
      fd.set("username", username);
      const res = next ? await followUser({}, fd) : await unfollowUser({}, fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      setFollowing(next);
      setFollowers((n) => Math.max(0, n + (next ? 1 : -1)));
    });
  };

  const shownFollowers = canFollow ? optimistic.followers : followers;

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-4">
        <UserAvatar name={displayName} size="lg" className="hidden sm:inline-flex" />
        <div className="min-w-0">
        <p className="meta mb-2">Food memory</p>
        <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
          {displayName}
        </h1>
        <p className="mt-2 text-muted-foreground">@{username}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span
            className="chip"
            title="Visits marked public — anyone can open them"
          >
            {publicCount} public visit{publicCount === 1 ? "" : "s"}
          </span>
          <Link
            href={profileFollowersHref(username)}
            className="chip transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {shownFollowers} follower{shownFollowers === 1 ? "" : "s"}
          </Link>
          <Link
            href={profileFollowingHref(username)}
            className="chip transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {followingCount} following
          </Link>
        </div>
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex flex-wrap justify-end gap-2">
          {isOwner ? (
            <Link
              href="/profile"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Settings
            </Link>
          ) : canFollow ? (
            <Button
              type="button"
              size="sm"
              variant={optimistic.following ? "outline" : "default"}
              disabled={pending}
              aria-pressed={optimistic.following}
              onClick={toggle}
              className={pending ? "opacity-80" : undefined}
            >
              {optimistic.following ? "Following" : "Follow"}
            </Button>
          ) : viewerNeedsUsername ? (
            <Link
              href="/onboarding/username"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              Claim username to follow
            </Link>
          ) : signedOut ? (
            <Link
              href={`/login?next=${encodeURIComponent(profileHref(username))}`}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              Sign in to follow
            </Link>
          ) : null}
          <CopyProfileLink username={username} />
        </div>
        {error && (
          <p className="max-w-[16rem] text-right text-sm text-destructive">{error}</p>
        )}
      </div>
    </div>
  );
}
