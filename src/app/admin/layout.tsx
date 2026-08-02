import Link from "next/link";
import { requireUser, canDelete } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Desk" },
  { href: "/admin/visit/new", label: "Log visit" },
  { href: "/admin/cities/new", label: "City" },
  { href: "/admin/places/new", label: "Place" },
  { href: "/admin/items/new", label: "Dish" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const allowDelete = await canDelete(user);

  return (
    <div>
      <div className="border-b border-border/60 bg-card/50">
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-3">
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
          <div className="flex items-center gap-3">
            <span className="meta max-w-[12rem] truncate">
              {user.email}
              {allowDelete ? " · delete ok" : ""}
            </span>
            <form action={logout}>
              <Button type="submit" variant="outline" size="xs">
                Log out
              </Button>
            </form>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
