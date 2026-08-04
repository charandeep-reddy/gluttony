"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Search, Dices, Users, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

const PILL_SPRING = { type: "spring" as const, stiffness: 480, damping: 36, mass: 0.7 };

const MOBILE_NAV = [
  { href: "/", label: "Home", icon: BrandHomeDot },
  { href: "/search", label: "Search", icon: Search },
  { href: "/pick", label: "Pick", icon: Dices },
  { href: "/rooms", label: "Rooms", icon: Users },
  { href: "/admin", label: "Journal", icon: LayoutGrid },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileNav() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const activeIndex = MOBILE_NAV.findIndex(({ href }) =>
    href === "/" ? pathname === "/" : isActive(pathname, href),
  );

  return (
    <nav
      className="liquid-glass fixed inset-x-3 py-0.5 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md overflow-hidden rounded-full md:hidden"
      aria-label="Mobile"
    >
      <ul className="relative flex h-14 items-stretch justify-around overflow-hidden px-1.5">
        {activeIndex >= 0 ? (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-y-1 left-1.5 z-0 rounded-full bg-primary/15"
            style={{ width: `calc((100% - 0.75rem) / ${MOBILE_NAV.length})` }}
            initial={false}
            animate={{ x: `${activeIndex * 100}%` }}
            transition={reduceMotion ? { duration: 0 } : PILL_SPRING}
          />
        ) : null}
        {MOBILE_NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : isActive(pathname, href);
          return (
            <li key={href} className="relative z-10 flex-1">
              <Link
                href={href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function BrandHomeDot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="13.5" cy="10.5" r="3" fill="currentColor" />
    </svg>
  );
}
