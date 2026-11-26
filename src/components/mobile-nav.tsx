"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Home, Compass, Users, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const PILL_SPRING = { type: "spring" as const, stiffness: 480, damping: 36, mass: 0.7 };

// Four plain destinations. Surprise me and Search live on Explore; the journal
// desk is under You. "match" lets a destination stay active on its child routes.
const MOBILE_NAV = [
  { href: "/", label: "Home", icon: Home, match: ["/"] },
  { href: "/places", label: "Explore", icon: Compass, match: ["/places", "/search", "/pick", "/feed"], prefetch: true },
  { href: "/rooms", label: "Plans", icon: Users, match: ["/rooms"], prefetch: true },
  { href: "/me", label: "You", icon: UserRound, match: ["/me", "/profile", "/u", "/admin"] },
] as const;

// First path segments that are not cities. Anything else below "/" is a city or
// place page, which belongs to Explore, so new cities need no change here.
const NON_CITY_ROOTS = new Set(["", "places", "search", "pick", "feed", "rooms", "me", "profile", "u", "admin", "login", "onboarding", "privacy", "terms", "~offline", "api", "serwist"]);

function isCityPath(pathname: string) {
  return !NON_CITY_ROOTS.has(pathname.split("/")[1] ?? "");
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileNav() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const found = MOBILE_NAV.findIndex(({ match }) => match.some((m) => isActive(pathname, m)));
  const activeIndex = found >= 0 ? found : isCityPath(pathname) ? 1 : -1;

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
        {MOBILE_NAV.map(({ href, label, icon: Icon, ...rest }, index) => {
          const active = index === activeIndex;
          return (
            <li key={href} className="relative z-10 flex-1">
              <Link
                href={href}
                prefetch={"prefetch" in rest ? rest.prefetch : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors",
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
