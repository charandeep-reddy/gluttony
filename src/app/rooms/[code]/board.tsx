"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Copy, Check } from "lucide-react";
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
const VOTE_DEBOUNCE_MS = 60;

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
  displayNameHint,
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
  displayNameHint: string;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [memberList, setMemberList] = useState(members);
  const [displayName, setDisplayName] = useState(displayNameHint);
  const [inviteUser, setInviteUser] = useState("");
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

  const invite = () => {
    startInvite(async () => {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("username", inviteUser);
      const res = await inviteByUsername({}, fd);
      if (res.error) setInviteMsg(res.error);
      else {
        setInviteMsg(`Invited @${inviteUser}`);
        setInviteUser("");
        if (res.member) {
          setMemberList((prev) => {
            if (prev.some((m) => m.username === res.member!.username)) return prev;
            return [...prev, res.member!];
          });
        }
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
              className="min-w-48 flex-1 border-b-2 border-foreground bg-transparent py-2 font-mono text-sm outline-none"
              placeholder="username"
            />
            <Button type="button" size="sm" onClick={invite} disabled={invitePending || !inviteUser}>
              Invite
            </Button>
          </div>
        </div>
      )}

      {inviteMsg && <p className="meta normal-case tracking-normal">{inviteMsg}</p>}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl">Options</h2>
          <span className="meta">
            {showResults
              ? `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`
              : `${listed.length} places`}
          </span>
        </div>
        <ul>
          {listed.map((opt) => {
            const pct = percentFor(opt.votes);
            return (
              <li
                key={opt.optionId}
                className={cn(
                  "border-l-4",
                  opt.selected
                    ? "border-primary bg-primary/15"
                    : opt.isWinner
                      ? "border-transparent bg-secondary/60"
                      : "border-transparent",
                )}
              >
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => vote(opt.optionId)}
                  className={cn(
                    "row w-full items-center gap-3 px-3 text-left transition-[transform,background-color] active:scale-[0.99] sm:px-4 disabled:opacity-60",
                    open && !opt.selected && "hover:bg-secondary/50",
                    opt.selected && "bg-primary/10",
                  )}
                >
                  {opt.placeImage && (
                    <MediaImage src={opt.placeImage} alt={opt.placeName} variant="thumb" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p
                        className={cn(
                          "truncate text-base sm:text-lg",
                          opt.selected && "font-medium text-primary",
                        )}
                      >
                        {opt.placeName}
                        {opt.isWinner && (
                          <span className="stamp ml-2 align-middle">Winner</span>
                        )}
                        {opt.selected && open && (
                          <span className="stamp ml-2 align-middle">Your pick</span>
                        )}
                      </p>
                      {showResults && (
                        <span
                          className={cn(
                            "score shrink-0 tabular-nums",
                            opt.selected && "text-primary",
                          )}
                        >
                          {pct}%
                        </span>
                      )}
                    </div>
                    <p className="meta mt-1">
                      {opt.cityName}
                      {" · "}
                      <span className="normal-case tracking-normal">{opt.address}</span>
                    </p>
                    {showResults && (
                      <div
                        className="mt-3 h-1.5 w-full overflow-hidden bg-border/60"
                        aria-hidden
                      >
                        <div
                          className="h-full bg-primary transition-[width] duration-300 ease-out"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    {showVoters && showResults && opt.voters.length > 0 && (
                      <p className="meta mt-2 normal-case tracking-normal">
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
        <ul>
          {memberList.map((m) => (
            <li key={`${m.username}-${m.role}`} className="row px-3 sm:px-4">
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
