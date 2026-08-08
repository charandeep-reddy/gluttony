"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, MapPin, Dices, Users, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

// Rooms leads: it's the surface people arrive on from a shared link and the
// one they come back for. Journal trails as the personal-archive section.
const DESKTOP_NAV = [
  { href: "/rooms", label: "Rooms", icon: Users, prefetch: true },
  { href: "/pick", label: "Pick", icon: Dices, prefetch: true },
  { href: "/places", label: "Places", icon: MapPin, prefetch: true },
  { href: "/search", label: "Search", icon: Search },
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
