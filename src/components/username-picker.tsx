"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { X } from "lucide-react";
import { searchProfiles } from "@/app/rooms/actions";
import { cn } from "@/lib/utils";

export type ProfileHit = { username: string; displayName: string };

type UsernamePickerProps = {
  /** Hidden form field: space-separated usernames (multi mode). */
  name?: string;
  /** Usernames to hide from results (self, existing members). */
  exclude?: string[];
  /** multi = chips for form submit; single = pick triggers onPick. */
  mode?: "multi" | "single";
  onPick?: (username: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

export function UsernamePicker({
  name,
  exclude = [],
  mode = "multi",
  onPick,
  placeholder = "Search by username",
  disabled = false,
  className,
}: UsernamePickerProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [hits, setHits] = useState<ProfileHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pending, startSearch] = useTransition();

  const blocked = [
    ...exclude.map((u) => u.toLowerCase()),
    ...selected.map((u) => u.toLowerCase()),
  ];

  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) {
      setHits([]);
      setOpen(false);
      return;
    }

    const t = setTimeout(() => {
      startSearch(async () => {
        const rows = await searchProfiles(q, blocked);
        setHits(rows);
        setActive(0);
        setOpen(true);
      });
    }, 180);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- search on query; blocked read at fire time
  }, [query, exclude.join(","), selected.join(",")]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const add = (username: string) => {
    const u = username.toLowerCase();
    if (blocked.includes(u)) return;
    if (mode === "single") {
      onPick?.(u);
      setQuery("");
      setHits([]);
      setOpen(false);
      return;
    }
    setSelected((prev) => (prev.includes(u) ? prev : [...prev, u]));
    setQuery("");
    setHits([]);
    setOpen(false);
    inputRef.current?.focus();
  };

  const remove = (username: string) => {
    setSelected((prev) => prev.filter((x) => x !== username));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && open && hits.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % hits.length);
      return;
    }
    if (e.key === "ArrowUp" && open && hits.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + hits.length) % hits.length);
      return;
    }
    if (e.key === "Enter" && open && hits[active]) {
      e.preventDefault();
      add(hits[active]!.username);
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "Backspace" && !query && mode === "multi" && selected.length) {
      remove(selected[selected.length - 1]!);
    }
  };

  return (
    <div ref={rootRef} className={cn("relative space-y-2", className)}>
      {name && mode === "multi" && (
        <input type="hidden" name={name} value={selected.join(" ")} />
      )}

      {mode === "multi" && selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((u) => (
            <li key={u}>
              <button
                type="button"
                onClick={() => remove(u)}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 border border-border bg-secondary/40 px-2 py-1 font-mono text-xs hover:border-foreground"
              >
                @{u}
                <X className="size-3 opacity-60" aria-hidden />
                <span className="sr-only">Remove {u}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && hits[active] ? `${listId}-${hits[active]!.username}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value.replace(/^@/, ""));
          }}
          onFocus={() => {
            if (hits.length) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="w-full border-b-2 border-foreground bg-transparent py-2 font-mono text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
        />
        {pending && (
          <span className="meta absolute right-0 top-1/2 -translate-y-1/2 normal-case tracking-normal">
            …
          </span>
        )}
      </div>

      {open && hits.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto border-2 border-foreground bg-background shadow-[4px_4px_0_0_var(--foreground)]"
        >
          {hits.map((hit, i) => (
            <li
              key={hit.username}
              role="option"
              aria-selected={i === active}
              id={`${listId}-${hit.username}`}
            >
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => add(hit.username)}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2.5 text-left",
                  i === active ? "bg-secondary" : "hover:bg-secondary/50",
                )}
              >
                <span className="flex size-8 shrink-0 items-center justify-center border border-border bg-secondary/60 font-mono text-xs uppercase">
                  {(hit.displayName || hit.username).slice(0, 1)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-mono text-sm">@{hit.username}</span>
                  <span className="meta mt-0.5 block truncate normal-case tracking-normal">
                    {hit.displayName}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && query.trim().length >= 1 && !pending && hits.length === 0 && (
        <p className="meta normal-case tracking-normal text-muted-foreground">
          No users match “{query.trim()}”
        </p>
      )}
    </div>
  );
}
