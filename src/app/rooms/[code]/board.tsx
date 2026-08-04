"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Check, Share2, MapPin } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { MediaImage } from "@/components/media-image";
import { createClient } from "@/lib/supabase/client";
import {
  castVote,
  closeRoom,
  inviteByUsername,
  inviteCloseFriends,
  inviteGroup,
  trackRoomClientEvent,
  type RoomActionState,
} from "../actions";
import { DeleteRoomButton } from "../delete-room-button";
import { UsernamePicker } from "@/components/username-picker";
import { InstallNudge } from "@/components/install-nudge";
import { ProfileLinkHint } from "@/components/profile-link-hint";
import { APP_RESUME_EVENT } from "@/lib/app-resume";
import { logVisitHref, placeHref } from "@/lib/links";
import { mapsDirectionsHref } from "@/lib/maps";
import { cn } from "@/lib/utils";

type GroupOpt = {
  id: number;
  name: string;
  memberCount: number;
  members: { username: string; displayName: string }[];
};

type CloseFriendOpt = {
  username: string;
  displayName: string;
};

type VoterEntry = {
  voterKey: string;
  displayName: string;
};

type OptionRow = {
  optionId: number;
  placeId: number;
  placeName: string;
  placeImage: string | null;
  cityName: string;
  citySlug: string;
  placeSlug: string;
  address: string;
  mapsUrl: string | null;
  votes: number;
  selected: boolean;
  isWinner: boolean;
  voters: VoterEntry[];
};

type MemberRow = {
  username: string;
  displayName: string;
  role: string;
};

type VoteChangePayload = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: Partial<{
    id: number;
    option_id: number;
    voter_key: string;
    display_name: string;
  }>;
  old: Partial<{
    id: number;
    option_id: number;
    voter_key: string;
    display_name: string;
  }>;
};

type BroadcastVote = {
  optionId: number | null;
  voterKey: string;
  displayName: string;
  action: "set" | "clear";
};

const GUEST_KEY_STORAGE = "poll_voter_client";
const VOTE_DEBOUNCE_MS = 200;

function readGuestKey(): string {
  try {
    const existing = localStorage.getItem(GUEST_KEY_STORAGE);
    if (existing) return existing;
    const key = crypto.randomUUID();
    localStorage.setItem(GUEST_KEY_STORAGE, key);
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

function withoutVoter(voters: VoterEntry[], voterKey: string) {
  return voters.filter((v) => v.voterKey !== voterKey);
}

function withVoter(voters: VoterEntry[], entry: VoterEntry) {
  const next = withoutVoter(voters, entry.voterKey);
  next.push(entry);
  return next;
}

function applyRemoteVote(prev: OptionRow[], payload: BroadcastVote): OptionRow[] {
  const entry: VoterEntry = {
    voterKey: payload.voterKey,
    displayName: payload.displayName.trim() || "Voter",
  };

  if (payload.action === "clear") {
    return prev.map((opt) => {
      if (!opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
      return {
        ...opt,
        voters: withoutVoter(opt.voters, entry.voterKey),
        votes: Math.max(0, opt.votes - 1),
      };
    });
  }

  if (payload.optionId == null) return prev;

  return prev.map((opt) => {
    if (opt.optionId === payload.optionId) {
      if (opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
      return {
        ...opt,
        voters: withVoter(opt.voters, entry),
        votes: opt.votes + 1,
      };
    }
    if (!opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
    return {
      ...opt,
      voters: withoutVoter(opt.voters, entry.voterKey),
      votes: Math.max(0, opt.votes - 1),
    };
  });
}

export function RoomBoard({
  code,
  roomId,
  status,
  isHost,
  isSignedIn,
  guestNeedsName,
  showVoters,
  voterKey: initialVoterKey,
  options: initialOptions,
  members,
  groups = [],
  closeFriends = [],
  displayNameHint,
  title,
}: {
  code: string;
  roomId: number;
  status: string;
  isHost: boolean;
  isSignedIn: boolean;
  guestNeedsName: boolean;
  showVoters: boolean;
  voterKey: string | null;
  options: OptionRow[];
  members: MemberRow[];
  groups?: GroupOpt[];
  closeFriends?: CloseFriendOpt[];
  displayNameHint: string;
  title: string;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [memberList, setMemberList] = useState(members);
  const [optimisticMembers, addOptimisticMembers] = useOptimistic(
    memberList,
    (current, added: MemberRow | MemberRow[]) => {
      const toAdd = Array.isArray(added) ? added : [added];
      const next = [...current];
      for (const m of toAdd) {
        if (!next.some((x) => x.username === m.username)) next.push(m);
      }
      return next;
    },
  );
  const [displayName, setDisplayName] = useState(displayNameHint);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareLabel, setShareLabel] = useState<"Share" | "Copied">("Share");
  const [invitePending, startInvite] = useTransition();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [voterKey, setVoterKey] = useState(initialVoterKey ?? "");
  const voteListRef = useRef<HTMLElement | null>(null);
  const [realtimeKey, setRealtimeKey] = useState(0);

  const voterKeyRef = useRef(voterKey);
  const optionIdsRef = useRef(new Set(initialOptions.map((o) => o.optionId)));
  const optionsRef = useRef(initialOptions);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const voteSeqRef = useRef(0);
  const pendingIntentRef = useRef<{
    seq: number;
    optionId: number | null;
    clear: boolean;
    key: string;
    name: string;
    snapshot: OptionRow[];
  } | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writingRef = useRef(false);
  const open = status === "open";
  const winner = useMemo(() => options.find((o) => o.isWinner) ?? null, [options]);

  useEffect(() => {
    voterKeyRef.current = voterKey;
  }, [voterKey]);

  useEffect(() => {
    if (initialVoterKey) {
      setVoterKey(initialVoterKey);
      try {
        localStorage.setItem(GUEST_KEY_STORAGE, initialVoterKey);
      } catch {
        /* ignore */
      }
      return;
    }
    if (guestNeedsName) {
      setVoterKey(readGuestKey());
    }
  }, [initialVoterKey, guestNeedsName]);

  useEffect(() => {
    optionIdsRef.current = new Set(initialOptions.map((o) => o.optionId));
    // Don't clobber an in-flight optimistic vote.
    if (pendingIntentRef.current) return;
    optionsRef.current = initialOptions;
    setOptions(initialOptions);
  }, [initialOptions]);

  useEffect(() => {
    setMemberList(members);
  }, [members]);

  useEffect(() => {
    const onResume = () => setRealtimeKey((k) => k + 1);
    window.addEventListener(APP_RESUME_EVENT, onResume);
    return () => window.removeEventListener(APP_RESUME_EVENT, onResume);
  }, []);

  useEffect(() => {
    const supabase = createClient();

    const patchOptions = (fn: (prev: OptionRow[]) => OptionRow[]) => {
      setOptions((prev) => {
        const next = fn(prev);
        optionsRef.current = next;
        return next;
      });
    };

    const onVoteChange = (payload: VoteChangePayload) => {
      const mine = voterKeyRef.current;
      if (payload.eventType === "INSERT") {
        const row = payload.new;
        if (!row?.option_id || !row.voter_key) return;
        if (mine && row.voter_key === mine) return;
        if (!optionIdsRef.current.has(row.option_id)) return;
        patchOptions((prev) =>
          applyRemoteVote(prev, {
            optionId: row.option_id!,
            voterKey: row.voter_key!,
            displayName: row.display_name?.trim() || "Voter",
            action: "set",
          }),
        );
        return;
      }
      if (payload.eventType === "DELETE") {
        const row = payload.old;
        if (!row?.option_id || !row.voter_key) return;
        if (mine && row.voter_key === mine) return;
        if (!optionIdsRef.current.has(row.option_id)) return;
        // Option-scoped: a move emits DELETE then INSERT; broadcast may already
        // have relocated the voter, so only touch this option_id.
        patchOptions((prev) =>
          prev.map((opt) => {
            if (opt.optionId !== row.option_id) return opt;
            if (!opt.voters.some((v) => v.voterKey === row.voter_key)) return opt;
            return {
              ...opt,
              voters: withoutVoter(opt.voters, row.voter_key!),
              votes: Math.max(0, opt.votes - 1),
            };
          }),
        );
        return;
      }
      if (payload.eventType === "UPDATE") {
        const next = payload.new;
        const prevRow = payload.old;
        if (mine && (next?.voter_key === mine || prevRow?.voter_key === mine)) return;
        if (
          prevRow?.option_id &&
          next?.option_id &&
          next.voter_key &&
          prevRow.option_id !== next.option_id
        ) {
          patchOptions((prev) =>
            applyRemoteVote(prev, {
              optionId: next.option_id!,
              voterKey: next.voter_key!,
              displayName: next.display_name?.trim() || "Voter",
              action: "set",
            }),
          );
        }
      }
    };

    const onBroadcast = (msg: { payload?: BroadcastVote }) => {
      const payload = msg.payload;
      if (!payload?.voterKey) return;
      if (voterKeyRef.current && payload.voterKey === voterKeyRef.current) return;
      if (payload.action === "set" && payload.optionId != null) {
        if (!optionIdsRef.current.has(payload.optionId)) return;
      }
      patchOptions((prev) => applyRemoteVote(prev, payload));
    };

    const channel = supabase.channel(`room-${code}`);
    // supabase-js overload resolution fails for "broadcast" with a typed callback.
    (channel as RealtimeChannel).on(
      "broadcast" as "broadcast",
      { event: "vote" },
      ((msg: { payload?: BroadcastVote }) => {
        onBroadcast(msg);
      }) as (payload: {
        type: "broadcast";
        event: string;
        [key: string]: unknown;
      }) => void,
    );
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "poll_votes" },
      onVoteChange,
    );
    channel.subscribe();

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [code, realtimeKey]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  const totalVotes = useMemo(
    () => options.reduce((sum, o) => sum + o.votes, 0),
    [options],
  );

  const hasVoted = useMemo(() => options.some((o) => o.selected), [options]);
  const showResults = hasVoted || !open;

  const listed = useMemo(() => {
    return [...options].sort(
      (a, b) => a.placeName.localeCompare(b.placeName) || a.optionId - b.optionId,
    );
  }, [options]);

  const percentFor = (votes: number) => {
    if (totalVotes === 0) return 0;
    return Math.round((votes / totalVotes) * 100);
  };

  const flushVote = () => {
    if (writingRef.current) return;
    const intent = pendingIntentRef.current;
    if (!intent) return;

    const { seq, optionId, clear, key, name, snapshot } = intent;
    writingRef.current = true;

    void (async () => {
      try {
        const fd = new FormData();
        fd.set("roomId", String(roomId));
        fd.set("voterKey", key);
        fd.set("displayName", name);
        if (clear) {
          fd.set("clear", "1");
          fd.set("optionId", "0");
        } else {
          fd.set("optionId", String(optionId));
        }

        const res: RoomActionState = await castVote({}, fd);

        // Stale response — a newer tap already owns the UI.
        if (pendingIntentRef.current?.seq !== seq) return;

        if (res.error) {
          optionsRef.current = snapshot;
          setOptions(snapshot);
          setInviteMsg(res.error);
          pendingIntentRef.current = null;
          return;
        }

        if (res.voterKey) setVoterKey(res.voterKey);
        pendingIntentRef.current = null;

        void channelRef.current?.send({
          type: "broadcast",
          event: "vote",
          payload: {
            optionId: clear ? null : optionId,
            voterKey: res.voterKey ?? key,
            displayName: name,
            action: clear ? "clear" : "set",
          } satisfies BroadcastVote,
        });
      } finally {
        writingRef.current = false;
        // Coalesced taps while we were writing — sync the latest intent.
        if (pendingIntentRef.current && pendingIntentRef.current.seq !== seq) {
          scheduleFlush();
        }
      }
    })();
  };

  const scheduleFlush = () => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      flushVote();
    }, VOTE_DEBOUNCE_MS);
  };

  const vote = (optionId: number) => {
    if (!open) return;
    if (guestNeedsName && !displayName.trim()) {
      setInviteMsg("Enter a display name to vote as a guest.");
      return;
    }

    const key = voterKey || (guestNeedsName ? readGuestKey() : "");
    if (guestNeedsName && key) setVoterKey(key);

    const myName = guestNeedsName
      ? displayName.trim()
      : displayNameHint.trim() || "You";
    const myEntry: VoterEntry = { voterKey: key, displayName: myName };

    const seq = ++voteSeqRef.current;
    const prev = optionsRef.current;
    const snapshot = pendingIntentRef.current?.snapshot ?? prev;
    const wasSelected = prev.find((o) => o.optionId === optionId)?.selected ?? false;
    const clear = wasSelected;

    const next = prev.map((opt) => {
      if (wasSelected) {
        if (opt.optionId !== optionId) return opt;
        return {
          ...opt,
          selected: false,
          votes: Math.max(0, opt.votes - 1),
          voters: withoutVoter(opt.voters, key),
        };
      }
      if (opt.optionId === optionId) {
        return {
          ...opt,
          selected: true,
          votes: opt.votes + 1,
          voters: withVoter(withoutVoter(opt.voters, key), myEntry),
        };
      }
      if (opt.selected || opt.voters.some((v) => v.voterKey === key)) {
        return {
          ...opt,
          selected: false,
          votes: Math.max(0, opt.votes - 1),
          voters: withoutVoter(opt.voters, key),
        };
      }
      return opt;
    });
    optionsRef.current = next;
    setOptions(next);

    setInviteMsg(null);
    pendingIntentRef.current = {
      seq,
      optionId: clear ? null : optionId,
      clear,
      key,
      name: myName,
      snapshot,
    };

    // Tell peers immediately (before server round-trip).
    void channelRef.current?.send({
      type: "broadcast",
      event: "vote",
      payload: {
        optionId: clear ? null : optionId,
        voterKey: key,
        displayName: myName,
        action: clear ? "clear" : "set",
      } satisfies BroadcastVote,
    });

    scheduleFlush();
  };

  const shareLink = async () => {
    const url = `${window.location.origin}/rooms/${code}`;
    const text = `Vote on tonight: ${title}`;
    const canNativeShare =
      typeof navigator.share === "function" &&
      (!navigator.canShare || navigator.canShare({ title, text, url }));

    if (canNativeShare) {
      try {
        await navigator.share({ title, text, url });
        void trackRoomClientEvent("room_share", {
          roomId,
          code,
          method: "native",
        });
        return;
      } catch (err) {
        // User cancelled share sheet — don't fall through to copy noise.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareLabel("Copied");
      setCopied(true);
      setTimeout(() => {
        setShareLabel("Share");
        setCopied(false);
      }, 1500);
      void trackRoomClientEvent("room_share", {
        roomId,
        code,
        method: "copy",
      });
    } catch {
      setInviteMsg("Couldn’t copy the link — copy it from the address bar.");
    }
  };

  const openWinnerMaps = () => {
    if (!winner) return;
    void trackRoomClientEvent("winner_maps_open", {
      roomId,
      code,
      placeId: winner.placeId,
    });
  };

  const invite = (username: string) => {
    const optimistic: MemberRow = {
      username,
      displayName: username,
      role: "member",
    };
    startInvite(async () => {
      addOptimisticMembers(optimistic);
      setInviteMsg(`Invited @${username}`);
      const fd = new FormData();
      fd.set("code", code);
      fd.set("username", username);
      const res = await inviteByUsername({}, fd);
      if (res.error) {
        setInviteMsg(res.error);
        return;
      }
      setInviteMsg(`Invited @${username}`);
      if (res.member) {
        setMemberList((prev) => {
          if (prev.some((m) => m.username === res.member!.username)) return prev;
          return [...prev, res.member!];
        });
      }
    });
  };

  const inviteWholeGroup = (groupId: number, groupName: string) => {
    const group = groups.find((g) => g.id === groupId);
    const optimistic =
      group?.members.map((m) => ({
        username: m.username,
        displayName: m.displayName,
        role: "member",
      })) ?? [];
    startInvite(async () => {
      if (optimistic.length) addOptimisticMembers(optimistic);
      setInviteMsg(`Inviting ${groupName}…`);
      const fd = new FormData();
      fd.set("code", code);
      fd.set("groupId", String(groupId));
      const res = await inviteGroup({}, fd);
      if (res.error) {
        setInviteMsg(res.error);
        return;
      }
      const count = res.invitedCount ?? res.members?.length ?? optimistic.length;
      setInviteMsg(`Invited ${groupName} (${count})`);
      if (res.members?.length) {
        setMemberList((prev) => {
          const next = [...prev];
          for (const m of res.members!) {
            if (!next.some((x) => x.username === m.username)) next.push(m);
          }
          return next;
        });
      }
    });
  };

  const inviteAllCloseFriends = () => {
    const optimistic = closeFriends.map((m) => ({
      username: m.username,
      displayName: m.displayName,
      role: "member",
    }));
    startInvite(async () => {
      if (optimistic.length) addOptimisticMembers(optimistic);
      setInviteMsg("Inviting Close friends…");
      const fd = new FormData();
      fd.set("code", code);
      const res = await inviteCloseFriends({}, fd);
      if (res.error) {
        setInviteMsg(res.error);
        return;
      }
      const count = res.invitedCount ?? res.members?.length ?? optimistic.length;
      setInviteMsg(`Invited Close friends (${count})`);
      if (res.members?.length) {
        setMemberList((prev) => {
          const next = [...prev];
          for (const m of res.members!) {
            if (!next.some((x) => x.username === m.username)) next.push(m);
          }
          return next;
        });
      }
    });
  };

  const guestCanVote = !guestNeedsName || displayName.trim().length > 0;

  return (
    <div className="space-y-8 pt-6">
      {guestNeedsName && open && (
        <label className="tile block space-y-2 border-primary/25 bg-primary/5 p-4">
          <span className="meta">Enter your name to vote</span>
          <input
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              if (e.target.value.trim().length > 0) {
                requestAnimationFrame(() => {
                  voteListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                });
              }
            }}
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
            placeholder="What should we call you?"
            autoFocus
          />
          {!guestCanVote && (
            <p className="text-sm text-muted-foreground">
              Add a name before you pick a place.
            </p>
          )}
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="button" variant="outline" onClick={shareLink} className="min-h-11 md:h-9 md:min-h-0">
          {copied ? <Check className="size-3.5" /> : <Share2 className="size-3.5" />}
          {shareLabel}
        </Button>
        {isHost && open && (
          <form action={closeRoom}>
            <input type="hidden" name="code" value={code} />
            <Button type="submit" variant="secondary" className="min-h-11 md:h-9 md:min-h-0">
              Close poll
            </Button>
          </form>
        )}
        {isHost && <DeleteRoomButton code={code} title={title} />}
      </div>

      {!open && winner && (
        <section className="space-y-3">
          <div className="tile overflow-hidden border-live/25">
            {winner.placeImage ? (
              <MediaImage
                src={winner.placeImage}
                alt={winner.placeName}
                variant="card"
                className="rounded-none"
              />
            ) : null}
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="meta mb-1">Tonight’s pick</p>
                  <h2 className="break-words font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                    {winner.placeName}
                  </h2>
                  <p className="meta mt-1 line-clamp-2">
                    {winner.cityName}
                    {" · "}
                    {winner.address}
                  </p>
                </div>
                <span className="chip-live shrink-0">Winner</span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <a
                  href={mapsDirectionsHref({
                    mapsUrl: winner.mapsUrl,
                    name: winner.placeName,
                    address: winner.address,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={openWinnerMaps}
                  className={cn(buttonVariants(), "w-full justify-center sm:w-auto")}
                >
                  <MapPin className="size-3.5" />
                  Open in Maps
                </a>
                <Link
                  href={
                    isSignedIn
                      ? logVisitHref({ placeId: winner.placeId })
                      : `/login?next=${encodeURIComponent(logVisitHref({ placeId: winner.placeId }))}`
                  }
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "w-full justify-center sm:w-auto",
                  )}
                >
                  {isSignedIn ? "Save to journal" : "Sign in to log"}
                </Link>
                <Link
                  href={placeHref(winner.citySlug, winner.placeSlug)}
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "w-full justify-center text-muted-foreground sm:w-auto",
                  )}
                >
                  Place page
                </Link>
              </div>
            </div>
          </div>
          <InstallNudge trigger="room" />
        </section>
      )}

      <section ref={voteListRef} className="scroll-mt-24">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">The table</h2>
          <span className="chip">
            {showResults
              ? `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
              : `${listed.length} places`}
          </span>
        </div>
        <ul className="space-y-2">
          {listed.map((opt) => {
            const pct = showResults ? percentFor(opt.votes) : 0;
            return (
              <li key={opt.optionId}>
                <button
                  type="button"
                  disabled={!open || !guestCanVote}
                  onClick={() => vote(opt.optionId)}
                  aria-pressed={opt.selected}
                  className={cn(
                    "relative w-full overflow-hidden rounded-xl border text-left",
                    "border-border/70 bg-card shadow-[var(--shadow-tile)]",
                    "transition-colors active:bg-secondary/40 disabled:cursor-not-allowed disabled:opacity-70",
                    opt.selected && "border-primary ring-2 ring-primary/20",
                    opt.isWinner && "border-live/70",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-500 ease-out",
                      opt.isWinner ? "bg-live/20" : "bg-primary/15",
                    )}
                    style={{ width: showResults ? `${pct}%` : 0 }}
                  />

                  <span className="relative flex min-h-14 items-center gap-3 px-3 py-3 sm:gap-3.5 sm:px-3.5">
                    <span
                      className={cn(
                        "inline-flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                        opt.selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/35 bg-transparent",
                      )}
                      aria-hidden
                    >
                      {opt.selected ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>

                    {opt.placeImage ? (
                      <MediaImage
                        src={opt.placeImage}
                        alt={opt.placeName}
                        variant="thumb"
                        className="size-11 rounded-lg sm:size-12"
                      />
                    ) : null}

                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-heading text-[15px] font-semibold sm:text-base">
                        {opt.placeName}
                        {opt.selected ? (
                          <span className="meta ml-2 font-sans font-medium normal-case tracking-normal">
                            · Your vote
                          </span>
                        ) : null}
                      </span>
                      <span className="meta mt-0.5 block truncate text-xs sm:text-[13px]">
                        {opt.cityName}
                        {" · "}
                        {opt.address}
                      </span>
                      {showVoters ? (
                        <span className="mt-1 block h-4 truncate text-xs text-muted-foreground">
                          {showResults && opt.voters.length > 0
                            ? opt.voters.map((v) => v.displayName).join(", ")
                            : "\u00a0"}
                        </span>
                      ) : null}
                    </span>

                    <span
                      className={cn(
                        "score w-10 shrink-0 text-right text-sm font-semibold sm:w-11",
                        !showResults && "invisible",
                      )}
                    >
                      {pct}%
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {isHost && open && (
        <div className="tile space-y-3 p-4 sm:p-5">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
            aria-expanded={inviteOpen}
            onClick={() => setInviteOpen((v) => !v)}
          >
            <span>
              <span className="block font-heading text-base font-semibold">Invite people</span>
              <span className="meta mt-0.5 block">
                {optimisticMembers.length} member{optimisticMembers.length === 1 ? "" : "s"}
              </span>
            </span>
            <span className="chip shrink-0">{inviteOpen ? "Hide" : "Show"}</span>
          </button>
          {inviteOpen ? (
            <div className="space-y-4 border-t border-border/50 pt-4">
              <div className="space-y-3">
                <p className="meta">Invite by username</p>
                <UsernamePicker
                  mode="single"
                  exclude={optimisticMembers.map((m) => m.username)}
                  onPick={invite}
                  disabled={invitePending}
                  placeholder="Search username…"
                />
              </div>
              <div className="space-y-3">
                <p className="meta">Close friends</p>
                {closeFriends.length === 0 ? (
                  <ProfileLinkHint
                    message="No close friends yet."
                    linkText="Add them in Settings"
                    href="/profile#close-friends"
                  />
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={invitePending}
                    onClick={inviteAllCloseFriends}
                    className="min-h-11 md:h-9 md:min-h-0"
                  >
                    Invite Close friends
                    <span className="meta ml-1.5 normal-case tracking-normal">
                      ({closeFriends.length})
                    </span>
                  </Button>
                )}
              </div>
              <div className="space-y-3">
                <p className="meta">Invite a group</p>
                {groups.length === 0 ? (
                  <ProfileLinkHint
                    message="No groups yet."
                    linkText="Create one in Settings"
                    href="/profile#groups"
                  />
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {groups.map((g) => (
                      <li key={g.id}>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={invitePending}
                          onClick={() => inviteWholeGroup(g.id, g.name)}
                          className="min-h-11 md:h-9 md:min-h-0"
                        >
                          {g.name}
                          <span className="meta ml-1.5 normal-case tracking-normal">
                            ({g.memberCount})
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {inviteMsg && <p className="text-sm text-muted-foreground">{inviteMsg}</p>}

      <section>
        <h2 className="mb-3 text-2xl">Members</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {optimisticMembers.map((m) => (
            <li
              key={`${m.username}-${m.role}`}
              className="tile flex min-w-0 items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">@{m.username}</p>
                <p className="meta mt-0.5 truncate">{m.displayName}</p>
              </div>
              <span className="chip shrink-0">{m.role}</span>
            </li>
          ))}
        </ul>
        {!isSignedIn && (
          <p className="mt-4 text-sm text-muted-foreground">
            Guests can vote with a name.{" "}
            <Link href="/login" className="font-medium text-primary underline-offset-2 hover:underline">
              Sign in
            </Link>{" "}
            to appear as a member.
          </p>
        )}
      </section>
    </div>
  );
}
