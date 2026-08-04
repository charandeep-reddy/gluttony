"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "identity", label: "Identity" },
  { id: "people", label: "People" },
  { id: "account", label: "Account" },
  { id: "danger-zone", label: "Delete" },
] as const;

export function SettingsNav() {
  return (
    <nav
      className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 mb-8 flex gap-2 overflow-x-auto overscroll-x-contain border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur-md [scrollbar-width:none] [-ms-overflow-style:none] sm:top-[calc(4rem+env(safe-area-inset-top))] sm:mx-0 sm:px-0 md:mb-0 md:block md:self-start md:overflow-visible md:border-0 md:bg-transparent md:py-0 [&::-webkit-scrollbar]:hidden"
      aria-label="Settings sections"
    >
      <ul className="flex min-w-max gap-2 md:min-w-0 md:flex-col md:gap-1">
        {SECTIONS.map(({ id, label }) => (
          <li key={id}>
            <Link
              href={`#${id}`}
              className={cn(
                "inline-flex h-11 items-center rounded-full px-3.5 text-sm font-medium transition-colors md:h-9",
                "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
