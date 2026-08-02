"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/media-image";
import { createClient } from "@/lib/supabase/client";
import {
  castVote,
  closeRoom,
  inviteByUsername,
  type RoomActionState,
} from "../actions";
import { cn } from "@/lib/utils";

type OptionRow = {
  optionId: number;
  placeName: string;
  placeImage: string | null;
  cityName: string;
  address: string;
  score: number;
  myVote: number;
  isWinner: boolean;
};

type MemberRow = {
  username: string;
  displayName: string;
  role: string;
};

export function RoomBoard({
  code,
  status,
  isHost,
  isSignedIn,
  guestNeedsName,
  options: initialOptions,
  members,
  displayNameHint,
}: {
  code: string;
  status: string;
  isHost: boolean;
  isSignedIn: boolean;
  guestNeedsName: boolean;
  options: OptionRow[];
  members: MemberRow[];
  displayNameHint: string;
}) {
  const router = useRouter();
  const [options, setOptions] = useState(initialOptions);
  const [displayName, setDisplayName] = useState(displayNameHint);
  const [inviteUser, setInviteUser] = useState("");
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const open = status === "open";

  useEffect(() => {
    setOptions(initialOptions);
  }, [initialOptions]);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`room-${code}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "poll_votes" },
        () => refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "poll_options" },
        () => refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [code, refresh]);

  const ranked = useMemo(
    () => [...options].sort((a, b) => b.score - a.score || a.optionId - b.optionId),
    [options],
  );

  const vote = (optionId: number, value: 1 | -1) => {
    if (!open) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("optionId", String(optionId));
      fd.set("value", String(value));
      if (guestNeedsName) fd.set("displayName", displayName);
      const res: RoomActionState = await castVote({}, fd);
      if (res.error) {
        setInviteMsg(res.error);
        return;
      }
      refresh();
    });
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/rooms/${code}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const invite = () => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("username", inviteUser);
      const res = await inviteByUsername({}, fd);
      if (res.error) setInviteMsg(res.error);
      else {
        setInviteMsg(`Invited @${inviteUser}`);
        setInviteUser("");
        refresh();
      }
    });
  };

  return (
    <div className="space-y-10 pt-8">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={copyLink}
          className="stamp hover:bg-primary hover:text-primary-foreground"
        >
          {copied ? (
            <>
              <Check className="mr-1 inline h-3 w-3" /> Copied
            </>
          ) : (
            <>
              <Copy className="mr-1 inline h-3 w-3" /> Copy link
            </>
          )}
        </button>
        {isHost && open && (
          <form action={closeRoom}>
            <input type="hidden" name="code" value={code} />
            <Button type="submit" variant="outline" size="sm">
              Close poll
            </Button>
          </form>
        )}
      </div>

      {guestNeedsName && open && (
        <label className="block max-w-sm space-y-2">
          <span className="meta">Your name (guest)</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none"
            placeholder="What should we call you?"
          />
        </label>
      )}

      {isHost && open && (
        <div className="space-y-3 border border-border p-4">
          <p className="meta">Invite by username</p>
          <div className="flex flex-wrap gap-2">
            <input
              value={inviteUser}
              onChange={(e) => setInviteUser(e.target.value)}
              className="min-w-[12rem] flex-1 border-b-2 border-foreground bg-transparent py-2 font-mono text-sm outline-none"
              placeholder="username"
            />
            <Button type="button" size="sm" onClick={invite} disabled={pending || !inviteUser}>
              Invite
            </Button>
          </div>
        </div>
      )}

      {inviteMsg && <p className="meta normal-case tracking-normal">{inviteMsg}</p>}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Options</h2>
          <span className="meta">{ranked.length}</span>
        </div>
        <ul>
          {ranked.map((opt) => (
            <li
              key={opt.optionId}
              className={cn("row items-center gap-3", opt.isWinner && "bg-secondary/60")}
            >
              {opt.placeImage && (
                <MediaImage src={opt.placeImage} alt={opt.placeName} variant="thumb" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-base sm:text-lg">
                  {opt.placeName}
                  {opt.isWinner && <span className="stamp ml-2 align-middle">Winner</span>}
                </p>
                <p className="meta mt-1">
                  {opt.cityName}
                  {" · "}
                  <span className="normal-case tracking-normal">{opt.address}</span>
                </p>
              </div>
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  disabled={!open || pending}
                  onClick={() => vote(opt.optionId, 1)}
                  className={cn(
                    "p-1 text-muted-foreground hover:text-primary disabled:opacity-40",
                    opt.myVote === 1 && "text-primary",
                  )}
                  aria-label={`Upvote ${opt.placeName}`}
                >
                  <ChevronUp className="h-5 w-5" />
                </button>
                <span className="score">{opt.score}</span>
                <button
                  type="button"
                  disabled={!open || pending}
                  onClick={() => vote(opt.optionId, -1)}
                  className={cn(
                    "p-1 text-muted-foreground hover:text-primary disabled:opacity-40",
                    opt.myVote === -1 && "text-primary",
                  )}
                  aria-label={`Downvote ${opt.placeName}`}
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-2xl">Members</h2>
        <ul>
          {members.map((m) => (
            <li key={`${m.username}-${m.role}`} className="row">
              <div>
                <p className="font-mono text-sm">@{m.username}</p>
                <p className="meta mt-1">{m.displayName}</p>
              </div>
              <span className="meta">{m.role}</span>
            </li>
          ))}
        </ul>
        {!isSignedIn && (
          <p className="meta mt-4 normal-case tracking-normal">
            Guests can vote with a name.{" "}
            <a href="/login" className="text-primary underline-offset-2 hover:underline">
              Sign in
            </a>{" "}
            to appear as a member.
          </p>
        )}
      </section>
    </div>
  );
}
