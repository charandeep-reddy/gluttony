"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Journal", exact: true },
  { href: "/admin/visit/new", label: "Log visit" },
  { href: "/admin/meal/new", label: "Log meal" },
  { href: "/admin/meals", label: "Meals" },
  { href: "/admin/cities/new", label: "City" },
  { href: "/admin/places/new", label: "Place" },
  { href: "/admin/items/new", label: "Dish" },
] as const;

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap items-center gap-1" aria-label="Journal">
      {links.map((l) => {
        const active = isActive(pathname, l.href, "exact" in l ? l.exact : false);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "inline-flex h-11 items-center rounded-full px-3 text-sm font-medium transition-colors md:h-9",
              active
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
