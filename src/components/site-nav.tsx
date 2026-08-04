"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, MapPin, Dices, Users, LayoutGrid, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const DESKTOP_NAV = [
  { href: "/search", label: "Search", icon: Search },
  { href: "/places", label: "Places", icon: MapPin, prefetch: true },
  { href: "/pick", label: "Pick", icon: Dices, prefetch: true },
  { href: "/rooms", label: "Rooms", icon: Users, prefetch: true },
  { href: "/admin", label: "Journal", icon: LayoutGrid },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNav() {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
      {DESKTOP_NAV.map(({ href, label, icon: Icon, ...rest }) => {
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
  );
}

export function ProfileNavLink({ className }: { className?: string }) {
  const pathname = usePathname();
  const active = isActive(pathname, "/profile");

  return (
    <Link
      href="/profile"
      className={cn(
        className,
        active && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
      )}
      aria-label="Profile"
    >
      <UserRound className="size-4" />
    </Link>
  );
}
