"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { followUser, unfollowUser } from "./actions";
import { Button } from "@/components/ui/button";

export function FollowButton({
  username,
  initiallyFollowing,
}: {
  username: string;
  initiallyFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initiallyFollowing);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFollowing(initiallyFollowing);
  }, [initiallyFollowing]);

  const [optimisticFollowing, setOptimisticFollowing] = useOptimistic(
    following,
    (_current, next: boolean) => next,
  );

  const toggle = () => {
    if (pending) return;
    const next = !optimisticFollowing;
    startTransition(async () => {
      setOptimisticFollowing(next);
      setError(null);
      const fd = new FormData();
      fd.set("username", username);
      const res = next ? await followUser({}, fd) : await unfollowUser({}, fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      setFollowing(next);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={optimisticFollowing ? "outline" : "default"}
        disabled={pending}
        aria-pressed={optimisticFollowing}
        onClick={toggle}
        className={pending ? "opacity-80" : undefined}
      >
        {optimisticFollowing ? "Following" : "Follow taste"}
      </Button>
      {error && <p className="max-w-[16rem] text-right text-sm text-destructive">{error}</p>}
    </div>
  );
}
