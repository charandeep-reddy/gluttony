"use client";

import Link from "next/link";
import { useRef } from "react";
import { ChevronDown, MapPin, X } from "lucide-react";

type City = { slug: string; name: string; state: string | null; count: number };

/**
 * City switcher as a bottom sheet (centered dialog on desktop). Lists only the
 * cities that have places today; new cities appear here as they are added.
 */
export function CityPicker({ cities }: { cities: City[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  if (cities.length === 0) return null;
  const label = cities.length === 1 ? cities[0]!.name : "Choose a city";

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
        className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold transition-colors hover:bg-accent"
      >
        <MapPin className="size-4 text-primary" aria-hidden />
        {label}
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <dialog
        ref={ref}
        aria-labelledby="city-picker-title"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl border border-border bg-card p-0 text-foreground shadow-[var(--shadow-lift)] backdrop:bg-background/70 sm:m-auto sm:max-w-md sm:rounded-3xl"
      >
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="city-picker-title" className="font-heading text-xl font-semibold">Choose a city</h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close"
              className="inline-flex size-11 items-center justify-center rounded-full bg-secondary"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <ul className="divide-y divide-border/70">
            {cities.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${c.slug}`}
                  className="flex min-h-14 items-center justify-between gap-3 py-2 hover:text-primary"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{c.name}</span>
                    {c.state ? <span className="meta block">{c.state}</span> : null}
                  </span>
                  <span className="meta shrink-0">
                    {c.count} {c.count === 1 ? "place" : "places"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="meta mt-4">More cities are coming soon.</p>
        </div>
      </dialog>
    </>
  );
}
