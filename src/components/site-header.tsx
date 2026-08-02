"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, MapPin, Dices, Users, LayoutGrid, UserRound } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/search", label: "Search", icon: Search },
  { href: "/places", label: "Places", icon: MapPin, prefetch: false },
  { href: "/pick", label: "Pick", icon: Dices },
  { href: "/rooms", label: "Rooms", icon: Users },
  { href: "/admin", label: "Desk", icon: LayoutGrid },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

const togglerClass =
  "inline-flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-4";

export function SiteHeader() {
  const pathname = usePathname();
  const profileActive = isActive(pathname, "/profile");

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="shell flex h-14 items-center justify-between gap-4 py-0 sm:h-16">
        <BrandMark />
        <div className="flex items-center gap-1">
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV.map(({ href, label, icon: Icon, ...rest }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={"prefetch" in rest ? rest.prefetch : undefined}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 opacity-70" aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
          <AnimatedThemeToggler className={togglerClass} duration={450} />
          <Link
            href="/profile"
            className={cn(
              togglerClass,
              profileActive && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
            )}
            aria-label="Profile"
          >
            <UserRound className="size-4" />
          </Link>
          <Link
            href="/search"
            className="inline-flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:text-foreground md:hidden"
            aria-label="Search"
          >
            <Search className="size-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  const pathname = usePathname();

  const mobile = [
    { href: "/", label: "Home", icon: BrandHomeDot },
    { href: "/search", label: "Search", icon: Search },
    { href: "/pick", label: "Pick", icon: Dices },
    { href: "/rooms", label: "Rooms", icon: Users },
    { href: "/places", label: "More", icon: MapPin, prefetch: false as const },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      aria-label="Mobile"
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch justify-around px-1">
        {mobile.map(({ href, label, icon: Icon, ...rest }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : href === "/places"
                ? pathname.startsWith("/places") ||
                  pathname.startsWith("/admin") ||
                  pathname.startsWith("/profile") ||
                  /^\/[^/]+$/.test(pathname)
                : isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                prefetch={"prefetch" in rest ? rest.prefetch : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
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

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/50 pb-20 md:pb-0">
      <div className="shell flex flex-col items-start justify-between gap-2 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <p>What I ate, where I ate it.</p>
        <p className="text-xs">Eat · note · return</p>
      </div>
    </footer>
  );
}
