"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export function SearchForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams.get("q") ?? "";
  const rating = ["1", "2", "3", "4", "5"].includes(searchParams.get("r") ?? "") ? (searchParams.get("r") as string) : "";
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

  const setPrice = (field: "min" | "max", value: string) => {
    const clamped = Number(value) < 0 ? "0" : value;
    const nextMin = field === "min" ? clamped : minPr;
    const nextMax = field === "max" ? clamped : maxPr;
    debounce(local, rating, nextMin, nextMax);
  };

  const clear = () => {
    setLocal("");
    push("", "", "", "");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b-2 border-foreground pb-2">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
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
          className="flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-lg"
        />
        {query && (
          <button onClick={clear} className="shrink-0 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="meta">Rating</span>
        {["", "1", "2", "3", "4", "5"].map((v) => (
          <button
            key={v}
            onClick={() => toggleRating(v)}
            className={
              rating === v
                ? "stamp border-foreground bg-foreground text-background"
                : "stamp"
            }
          >
            {v ? `${v}+` : "any"}
          </button>
        ))}

        <span className="meta ml-2">Price</span>
        <input
          type="number"
          min="0"
          placeholder="₹ min"
          defaultValue={minPr}
          key={`min-${pathname}-${query}`}
          onChange={(e) => setPrice("min", e.target.value)}
          className="w-16 border-b border-border bg-transparent px-1 font-mono text-xs outline-none placeholder:text-muted-foreground"
        />
        <span className="text-xs text-muted-foreground">–</span>
        <input
          type="number"
          min="0"
          placeholder="₹ max"
          defaultValue={maxPr}
          key={`max-${pathname}-${query}`}
          onChange={(e) => setPrice("max", e.target.value)}
          className="w-16 border-b border-border bg-transparent px-1 font-mono text-xs outline-none placeholder:text-muted-foreground"
        />
      </div>
    </div>
  );
}
