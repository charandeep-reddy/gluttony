import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Journal" },
  { href: "/admin/visit/new", label: "Log visit" },
  { href: "/admin/cities/new", label: "City" },
  { href: "/admin/places/new", label: "Place" },
  { href: "/admin/items/new", label: "Dish" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <div>
      <div className="border-b border-border/60 bg-card/50">
        <div className="shell flex flex-wrap items-center gap-3 py-3">
          <nav className="flex flex-wrap items-center gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      {children}
    </div>
  );
}
