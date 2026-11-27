"use client";

import { useOptimistic, useState, useTransition } from "react";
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
  // Re-sync when the server sends fresh counts (adjust state during render, not in an effect).
  const [seen, setSeen] = useState({ initiallyFollowing, initialFollowers });
  if (seen.initiallyFollowing !== initiallyFollowing || seen.initialFollowers !== initialFollowers) {
    setSeen({ initiallyFollowing, initialFollowers });
    setFollowing(initiallyFollowing);
    setFollowers(initialFollowers);
  }
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
    <div className="flex flex-col gap-5">
      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
        <UserAvatar name={displayName} size="lg" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="meta mb-2">Food memory</p>
          <h1 className="break-words font-heading text-3xl font-bold tracking-tight sm:text-5xl">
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

      <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {isOwner ? (
          <Link
            href="/profile"
            className={cn(buttonVariants({ variant: "outline" }), "w-full justify-center sm:w-auto")}
          >
            Settings
          </Link>
        ) : canFollow ? (
          <Button
            type="button"
            variant={optimistic.following ? "outline" : "default"}
            disabled={pending}
            aria-pressed={optimistic.following}
            onClick={toggle}
            className={cn("w-full sm:w-auto", pending && "opacity-80")}
          >
            {optimistic.following ? "Following" : "Follow"}
          </Button>
        ) : viewerNeedsUsername ? (
          <Link
            href="/onboarding/username"
            className={cn(buttonVariants(), "w-full justify-center sm:w-auto")}
          >
            Claim username to follow
          </Link>
        ) : signedOut ? (
          <Link
            href={`/login?next=${encodeURIComponent(profileHref(username))}`}
            className={cn(buttonVariants(), "w-full justify-center sm:w-auto")}
          >
            Sign in to follow
          </Link>
        ) : null}
        <div className="w-full sm:w-auto [&_button]:w-full [&_button]:justify-center sm:[&_button]:w-auto">
          <CopyProfileLink username={username} />
        </div>
        {error && (
          <p className="text-sm text-destructive sm:ml-auto sm:text-right">{error}</p>
        )}
      </div>
    </div>
  );
}
