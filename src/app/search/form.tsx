"use client";

import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchForm({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const query = searchParams.get("q") ?? "";
  const rating = ["1", "2", "3", "4", "5"].includes(searchParams.get("r") ?? "")
    ? (searchParams.get("r") as string)
    : "";

  const [local, setLocal] = useState(query);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocal(query);
  }, [query]);

  useEffect(() => {
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (query) return;
    const mq = window.matchMedia("(min-width: 640px)");
    if (mq.matches) inputRef.current?.focus();
  }, [query]);

  const push = useCallback(
    (q: string, r: string) => {
      const p = new URLSearchParams();
      if (q) p.set("q", q);
      if (r) p.set("r", r);
      const s = p.toString();
      startTransition(() => {
        router.replace(pathname + (s ? `?${s}` : ""), { scroll: false });
      });
    },
    [router, pathname],
  );

  const debounce = (q: string, r: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => push(q, r), 300);
  };

  const flush = (q: string, r: string) => {
    clearTimeout(timer.current);
    push(q, r);
  };

  const toggleRating = (v: string) => {
    const next = rating === v ? "" : v;
    flush(local, next);
  };

  const clearQuery = () => {
    clearTimeout(timer.current);
    setLocal("");
    push("", rating);
  };

  const resetFilters = () => {
    clearTimeout(timer.current);
    push(local, "");
  };

  const hasText = local.length > 0;
  const hasRating = rating.length > 0;

  return (
    <>
      <form
        className="sticky top-14 z-30 -mx-4 space-y-3 border-b border-border/50 bg-background/95 px-4 py-3 sm:static sm:z-auto sm:mx-0 sm:space-y-4 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0"
        onSubmit={(e) => {
          e.preventDefault();
          flush(local, rating);
        }}
        role="search"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 shadow-[var(--shadow-tile)] focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/20 sm:gap-3 sm:px-4">
          {isPending ? (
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
            placeholder="Places, dishes, cities…"
            value={local}
            onChange={(e) => {
              const next = e.target.value;
              setLocal(next);
              debounce(next, rating);
            }}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            aria-label="Search"
            aria-busy={isPending}
          />
          {hasText && (
            <button
              type="button"
              onClick={clearQuery}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Minimum rating"
          >
            {["", "1", "2", "3", "4", "5"].map((v) => (
              <button
                key={v || "any"}
                type="button"
                onClick={() => toggleRating(v)}
                aria-pressed={rating === v}
                className={cn(
                  "inline-flex h-10 min-w-11 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors",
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
              className="meta shrink-0 hover:text-foreground"
            >
              Reset
            </button>
          )}
        </div>
      </form>

      <div
        className={cn(
          "transition-opacity duration-150",
          isPending && "pointer-events-none opacity-55",
        )}
        aria-busy={isPending}
      >
        {children}
      </div>
    </>
  );
}
