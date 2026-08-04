"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/admin/fields";
import { UsernamePicker } from "@/components/username-picker";
import {
  addCloseFriend,
  removeCloseFriend,
  type CloseFriendActionState,
} from "./actions";

type Friend = { username: string; displayName: string };

export function CloseFriendsSection({
  friends: initialFriends,
  selfUsername,
}: {
  friends: Friend[];
  selfUsername: string;
}) {
  const router = useRouter();
  const [friends, setFriends] = useState(initialFriends);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFriends(initialFriends);
  }, [initialFriends]);

  const [optimisticFriends, applyOptimistic] = useOptimistic(
    friends,
    (
      current: Friend[],
      action: { type: "add"; member: Friend } | { type: "remove"; username: string },
    ) => {
      if (action.type === "add") {
        if (current.some((f) => f.username === action.member.username)) return current;
        return [...current, action.member].sort((a, b) =>
          a.username.localeCompare(b.username),
        );
      }
      return current.filter((f) => f.username !== action.username);
    },
  );

  const onAdd = (username: string) => {
    if (pending) return;
    const optimistic: Friend = { username, displayName: username };
    startTransition(async () => {
      applyOptimistic({ type: "add", member: optimistic });
      setError(null);
      const fd = new FormData();
      fd.set("username", username);
      const res: CloseFriendActionState = await addCloseFriend({}, fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.member) {
        setFriends((prev) => {
          if (prev.some((f) => f.username === res.member!.username)) return prev;
          return [...prev, res.member!].sort((a, b) =>
            a.username.localeCompare(b.username),
          );
        });
      }
      router.refresh();
    });
  };

  const onRemove = (username: string) => {
    if (pending) return;
    startTransition(async () => {
      applyOptimistic({ type: "remove", username });
      setError(null);
      const fd = new FormData();
      fd.set("username", username);
      const res = await removeCloseFriend({}, fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      setFriends((prev) => prev.filter((f) => f.username !== username));
      router.refresh();
    });
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Close friends
        </h2>
        <p className="lede mt-2 max-w-md">
          Only these people see visits you mark Close friends — not everyone who
          follows you.
        </p>
      </div>

      <div className="space-y-3">
        <p className="meta">Add someone</p>
        <UsernamePicker
          mode="single"
          exclude={[selfUsername, ...optimisticFriends.map((f) => f.username)]}
          onPick={onAdd}
          disabled={pending}
          placeholder="Search username…"
        />
      </div>

      <FormError message={error ?? undefined} />

      {optimisticFriends.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No close friends yet. Add people you trust with private notes.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {optimisticFriends.map((f) => (
            <li key={f.username}>
              <span className="chip inline-flex items-center gap-1.5 font-mono">
                @{f.username}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onRemove(f.username)}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-destructive disabled:opacity-50"
                  aria-label={`Remove @${f.username}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
