"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams.get("q") ?? "";
  const rating = ["1", "2", "3", "4", "5"].includes(searchParams.get("r") ?? "")
    ? (searchParams.get("r") as string)
    : "";
  const maxPr = searchParams.get("max") ?? "";
  const minPr = searchParams.get("min") ?? "";

  const [local, setLocal] = useState(query);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const push = useCallback(
    (q: string, r: string, min: string, max: string) => {
      const p = new URLSearchParams();
      if (q) p.set("q", q);
      if (r) p.set("r", r);
      if (min) p.set("min", min);
      if (max) p.set("max", max);
      const s = p.toString();
      router.replace(pathname + (s ? `?${s}` : ""), { scroll: false });
    },
    [router, pathname],
  );

  const debounce = (q: string, r: string, min: string, max: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => push(q, r, min, max), 300);
  };

  const toggleRating = (v: string) => {
    const next = rating === v ? "" : v;
    debounce(local, next, minPr, maxPr);
  };

  const clear = () => {
    setLocal("");
    push("", "", "", "");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-tile)] focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input
          key={pathname + query}
          type="text"
          autoFocus
          placeholder="Search places, dishes, cities, reviews…"
          value={local}
          onChange={(e) => {
            setLocal(e.target.value);
            debounce(e.target.value, rating, minPr, maxPr);
          }}
          className="min-h-11 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-lg"
        />
        {query && (
          <button
            type="button"
            onClick={clear}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <span className="meta sr-only sm:not-sr-only sm:mr-1">Rating</span>
        {["", "1", "2", "3", "4", "5"].map((v) => (
          <button
            key={v || "any"}
            type="button"
            onClick={() => toggleRating(v)}
            className={cn(
              "inline-flex h-10 min-w-11 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors",
              rating === v
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-accent",
            )}
          >
            {v ? `${v}+` : "any"}
          </button>
        ))}
      </div>
    </div>
  );
}
