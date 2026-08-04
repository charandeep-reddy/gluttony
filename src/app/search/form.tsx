"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import type { SearchResult } from "@/db/search";
import { cn } from "@/lib/utils";
import { searchAction } from "./actions";
import { SearchResults } from "./results";

function buildSearchPath(q: string, r: string) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (r) p.set("r", r);
  const s = p.toString();
  return s ? `/search?${s}` : "/search";
}

function softReplaceUrl(q: string, r: string) {
  window.history.replaceState(null, "", buildSearchPath(q, r));
}

export function SearchClient({
  initialQuery,
  initialRating,
  initialResults,
}: {
  initialQuery: string;
  initialRating: number;
  initialResults: SearchResult[];
}) {
  const initialR =
    initialRating >= 1 && initialRating <= 5 ? String(initialRating) : "";

  const [local, setLocal] = useState(initialQuery);
  const [rating, setRating] = useState(initialR);
  const [results, setResults] = useState(initialResults);
  const [activeTerm, setActiveTerm] = useState(initialQuery.trim());
  const [activeRating, setActiveRating] = useState(initialRating);
  const [pending, setPending] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(initialR.length > 0);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (initialQuery) return;
    const mq = window.matchMedia("(min-width: 640px)");
    if (mq.matches) inputRef.current?.focus();
  }, [initialQuery]);

  const runSearch = useCallback(async (q: string, r: string) => {
    const term = q.trim();
    const minRating = Math.max(0, Number(r) || 0);
    softReplaceUrl(term, r);

    if (!term) {
      requestId.current += 1;
      setResults([]);
      setActiveTerm("");
      setActiveRating(minRating);
      setPending(false);
      return;
    }

    const id = ++requestId.current;
    setPending(true);
    try {
      const data = await searchAction(term, minRating);
      if (id !== requestId.current) return;
      setResults(data);
      setActiveTerm(term);
      setActiveRating(minRating);
    } finally {
      if (id === requestId.current) setPending(false);
    }
  }, []);

  const debounce = (q: string, r: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void runSearch(q, r);
    }, 300);
  };

  const flush = (q: string, r: string) => {
    clearTimeout(timer.current);
    void runSearch(q, r);
  };

  const toggleRating = (v: string) => {
    const next = rating === v ? "" : v;
    setRating(next);
    flush(local, next);
  };

  const clearQuery = () => {
    clearTimeout(timer.current);
    setLocal("");
    void runSearch("", rating);
  };

  const resetFilters = () => {
    clearTimeout(timer.current);
    setRating("");
    void runSearch(local, "");
  };

  const hasText = local.length > 0;
  const hasRating = rating.length > 0;
  const showResults = activeTerm.length > 0;

  return (
    <>
      <form
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-4 border-b border-border/50 bg-background/95 px-4 py-3 sm:static sm:z-auto sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0"
        onSubmit={(e) => {
          e.preventDefault();
          flush(local, rating);
        }}
        role="search"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 shadow-[var(--shadow-tile)] focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20 sm:gap-3 sm:px-4">
          {pending ? (
            <LoaderCircle
              className="size-5 shrink-0 animate-spin text-primary"
              aria-hidden
            />
          ) : (
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          )}
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="People, places, dishes…"
            value={local}
            onChange={(e) => {
              const next = e.target.value;
              setLocal(next);
              debounce(next, rating);
            }}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            aria-label="Search"
            aria-busy={pending}
          />
          {hasText && (
            <button
              type="button"
              onClick={clearQuery}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </form>

      <div className="mt-3 space-y-2 sm:mt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={cn(
              "inline-flex h-11 items-center rounded-full px-3.5 text-sm font-semibold transition-colors sm:hidden",
              hasRating || filtersOpen
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {hasRating ? `Dish ${rating}+` : "Filter dishes"}
          </button>
          {hasRating && (
            <button
              type="button"
              onClick={resetFilters}
              className="meta shrink-0 hover:text-foreground sm:hidden"
            >
              Reset
            </button>
          )}
        </div>

        <div
          className={cn(
            "relative",
            !filtersOpen && "hidden sm:block",
          )}
        >
          <div className="flex items-center gap-2">
            <div
              className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Minimum dish rating"
            >
              {["", "1", "2", "3", "4", "5"].map((v) => (
                <button
                  key={v || "any"}
                  type="button"
                  onClick={() => toggleRating(v)}
                  aria-pressed={rating === v}
                  className={cn(
                    "inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors",
                    rating === v
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-accent",
                  )}
                >
                  {v ? `${v}+` : "Any"}
                </button>
              ))}
            </div>
            {hasRating && (
              <button
                type="button"
                onClick={resetFilters}
                className="meta hidden shrink-0 hover:text-foreground sm:inline"
              >
                Reset
              </button>
            )}
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent sm:hidden"
            aria-hidden
          />
          <p className="mt-1.5 text-xs text-muted-foreground">Filters dish results only.</p>
        </div>
      </div>

      <div
        className={cn(
          "transition-opacity duration-150",
          pending && "pointer-events-none opacity-55",
        )}
        aria-busy={pending}
      >
        <SearchResults
          term={activeTerm}
          minRating={activeRating}
          results={results}
          showResults={showResults}
        />
      </div>
    </>
  );
}
