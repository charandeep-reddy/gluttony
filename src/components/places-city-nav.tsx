"use client";

import { cn } from "@/lib/utils";

export function PlacesCityNav({
  cities,
}: {
  cities: { slug: string; name: string }[];
}) {
  if (cities.length < 3) return null;

  const scrollTo = (slug: string) => {
    document.getElementById(`city-${slug}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <nav
      className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 mb-6 flex gap-2 overflow-x-auto overscroll-x-contain border-b border-border/50 bg-background/95 px-4 py-3 backdrop-blur-md [scrollbar-width:none] [-ms-overflow-style:none] sm:static sm:z-auto sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 [&::-webkit-scrollbar]:hidden"
      aria-label="Jump to city"
    >
      {cities.map((city) => (
        <button
          key={city.slug}
          type="button"
          onClick={() => scrollTo(city.slug)}
          className={cn(
            "inline-flex h-11 shrink-0 items-center rounded-full bg-secondary px-3.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent sm:h-9",
          )}
        >
          {city.name}
        </button>
      ))}
    </nav>
  );
}
