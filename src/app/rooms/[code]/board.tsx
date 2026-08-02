"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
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

const GUEST_KEY_STORAGE = "poll_voter_client";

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

export function RoomBoard({
  code,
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
  const votingRef = useRef(false);
  const voterKeyRef = useRef(voterKey);
  const optionIdsRef = useRef(new Set(initialOptions.map((o) => o.optionId)));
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
    if (votingRef.current) return;
    setOptions(initialOptions);
  }, [initialOptions]);

  useEffect(() => {
    setMemberList(members);
  }, [members]);

  useEffect(() => {
    const supabase = createClient();

    const onVoteChange = (payload: VoteChangePayload) => {
      const mine = voterKeyRef.current;
      if (payload.eventType === "INSERT") {
        const row = payload.new;
        if (!row?.option_id || !row.voter_key) return;
        if (mine && row.voter_key === mine) return;
        if (!optionIdsRef.current.has(row.option_id)) return;
        const entry: VoterEntry = {
          voterKey: row.voter_key,
          displayName: row.display_name?.trim() || "Voter",
        };
        setOptions((prev) =>
          prev.map((opt) => {
            if (opt.optionId !== row.option_id) {
              // Single-choice: drop this voter from any other option if present.
              if (!opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
              return {
                ...opt,
                voters: withoutVoter(opt.voters, entry.voterKey),
                votes: Math.max(0, opt.votes - 1),
              };
            }
            if (opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
            return {
              ...opt,
              voters: withVoter(opt.voters, entry),
              votes: opt.votes + 1,
            };
          }),
        );
        return;
      }
      if (payload.eventType === "DELETE") {
        const row = payload.old;
        if (!row?.option_id || !row.voter_key) return;
        if (mine && row.voter_key === mine) return;
        if (!optionIdsRef.current.has(row.option_id)) return;
        setOptions((prev) =>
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
          const entry: VoterEntry = {
            voterKey: next.voter_key,
            displayName: next.display_name?.trim() || "Voter",
          };
          setOptions((prev) =>
            prev.map((opt) => {
              if (opt.optionId === prevRow.option_id) {
                return {
                  ...opt,
                  voters: withoutVoter(opt.voters, entry.voterKey),
                  votes: Math.max(0, opt.votes - 1),
                };
              }
              if (opt.optionId === next.option_id) {
                if (opt.voters.some((v) => v.voterKey === entry.voterKey)) return opt;
                return {
                  ...opt,
                  voters: withVoter(opt.voters, entry),
                  votes: opt.votes + 1,
                };
              }
              return opt;
            }),
          );
        }
      }
    };

    const channel = supabase
      .channel(`room-${code}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "poll_votes" },
        onVoteChange,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [code]);

  const totalVotes = useMemo(
    () => options.reduce((sum, o) => sum + o.votes, 0),
    [options],
  );

  const hasVoted = useMemo(() => options.some((o) => o.selected), [options]);
  const showResults = hasVoted || !open;

  const ranked = useMemo(() => {
    const list = [...options];
    if (showResults) {
      list.sort((a, b) => b.votes - a.votes || a.optionId - b.optionId);
    } else {
      list.sort((a, b) => a.optionId - b.optionId);
    }
    return list;
  }, [options, showResults]);

  const percentFor = (votes: number) => {
    if (totalVotes === 0) return 0;
    return Math.round((votes / totalVotes) * 100);
  };

  const vote = (optionId: number) => {
    if (!open || votingRef.current) return;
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

    let snapshot: OptionRow[] | null = null;
    setOptions((prev) => {
      snapshot = prev;
      const wasSelected = prev.find((o) => o.optionId === optionId)?.selected ?? false;
      return prev.map((opt) => {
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
    });
    setInviteMsg(null);
    votingRef.current = true;

    void (async () => {
      try {
        const fd = new FormData();
        fd.set("optionId", String(optionId));
        if (guestNeedsName) {
          fd.set("displayName", displayName.trim());
          if (key) fd.set("voterKey", key);
        }
        const res: RoomActionState = await castVote({}, fd);
        if (res.error) {
          if (snapshot) setOptions(snapshot);
          setInviteMsg(res.error);
        } else if (res.voterKey) {
          setVoterKey(res.voterKey);
        }
      } finally {
        votingRef.current = false;
      }
    })();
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
              : `${ranked.length} places`}
          </span>
        </div>
        <ul>
          {ranked.map((opt) => {
            const pct = percentFor(opt.votes);
            return (
              <li key={opt.optionId} className={cn(opt.isWinner && "bg-secondary/60")}>
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => vote(opt.optionId)}
                  className={cn(
                    "row w-full items-center gap-3 px-3 text-left sm:px-4 disabled:opacity-60",
                    opt.selected && "bg-secondary/40",
                  )}
                >
                  {opt.placeImage && (
                    <MediaImage src={opt.placeImage} alt={opt.placeName} variant="thumb" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-base sm:text-lg">
                        {opt.placeName}
                        {opt.isWinner && (
                          <span className="stamp ml-2 align-middle">Winner</span>
                        )}
                        {opt.selected && open && (
                          <span className="meta ml-2 normal-case tracking-normal">Your pick</span>
                        )}
                      </p>
                      {showResults && (
                        <span className="score shrink-0 tabular-nums">{pct}%</span>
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
