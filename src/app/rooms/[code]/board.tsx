"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Copy, Check, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/media-image";
import { createClient } from "@/lib/supabase/client";
import {
  castVote,
  closeRoom,
  inviteByUsername,
  inviteGroup,
  type RoomActionState,
} from "../actions";
import { DeleteRoomButton } from "../delete-room-button";
import { UsernamePicker } from "@/components/username-picker";
import { cn } from "@/lib/utils";

type GroupOpt = {
  id: number;
  name: string;
  memberCount: number;
  members: { username: string; displayName: string }[];
};

type VoterEntry = {
  voterKey: string;
  displayName: string;
};

type OptionRow = {
  optionId: number;
  placeName: string;
  placeImage: string | null;
  cityName: string;
  address: string;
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
  const [invitePending, startInvite] = useTransition();
  const [voterKey, setVoterKey] = useState(initialVoterKey ?? "");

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
  }, [code]);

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

  const copyLink = async () => {
    const url = `${window.location.origin}/rooms/${code}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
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

  return (
    <div className="space-y-8 pt-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="button" variant="outline" size="sm" onClick={copyLink}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        {isHost && open && (
          <form action={closeRoom}>
            <input type="hidden" name="code" value={code} />
            <Button type="submit" variant="secondary" size="sm">
              Close poll
            </Button>
          </form>
        )}
        {isHost && <DeleteRoomButton code={code} title={title} />}
      </div>

      {guestNeedsName && open && (
        <label className="tile block max-w-sm space-y-2 p-4">
          <span className="meta">Your name (guest)</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
            placeholder="What should we call you?"
          />
        </label>
      )}

      {isHost && open && (
        <div className="tile space-y-4 p-4 sm:p-5">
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
            <p className="meta">Invite a group</p>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No groups yet.{" "}
                <Link
                  href="/profile"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Create one on your profile
                </Link>
                .
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <li key={g.id}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={invitePending}
                      onClick={() => inviteWholeGroup(g.id, g.name)}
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
      )}

      {inviteMsg && <p className="text-sm text-muted-foreground">{inviteMsg}</p>}

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">The table</h2>
          <span className="chip">
            {showResults
              ? `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
              : `${listed.length} places`}
          </span>
        </div>
        <ul className="space-y-3">
          {listed.map((opt) => {
            const pct = showResults ? percentFor(opt.votes) : 0;
            return (
              <li key={opt.optionId}>
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => vote(opt.optionId)}
                  className={cn(
                    "tile tile-lift flex w-full items-center gap-3 p-3 text-left sm:gap-4 sm:p-4",
                    "transition-transform active:scale-[0.99] disabled:opacity-70",
                    opt.selected && open && "ring-2 ring-primary/70",
                    opt.isWinner && "ring-2 ring-live/60",
                  )}
                >
                  {opt.placeImage && (
                    <MediaImage src={opt.placeImage} alt={opt.placeName} variant="thumb" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate font-heading text-base font-semibold sm:text-lg">
                        {opt.placeName}
                      </p>
                      {showResults && (
                        <span className="score shrink-0 text-base font-medium tabular-nums">
                          {pct}%
                        </span>
                      )}
                    </div>
                    {(opt.isWinner || (opt.selected && open)) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {opt.isWinner && <span className="chip-live">Winner</span>}
                        {opt.selected && open && (
                          <span
                            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                            title="Your pick"
                            aria-label="Your pick"
                          >
                            <User className="size-3.5" strokeWidth={2.25} />
                          </span>
                        )}
                      </div>
                    )}
                    <p className="meta mt-1 truncate">
                      {opt.cityName}
                      {" · "}
                      {opt.address}
                    </p>
                    <div
                      className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary"
                      aria-hidden
                    >
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-500 ease-out",
                          opt.isWinner ? "bg-live" : "bg-primary",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {showVoters && showResults && opt.voters.length > 0 && (
                      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                        {opt.voters.map((v) => v.displayName).join(", ")}
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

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
