import Link from "next/link";
import { requireUser, canDelete } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const allowDelete = await canDelete(user);

  return (
    <div>
      <div className="border-b border-border bg-secondary/40">
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-3">
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em]">
            <Link href="/admin" className="hover:text-primary">
              Desk
            </Link>
            <Link href="/admin/visit/new" className="hover:text-primary">
              Log visit
            </Link>
            <Link href="/admin/cities/new" className="hover:text-primary">
              City
            </Link>
            <Link href="/admin/places/new" className="hover:text-primary">
              Place
            </Link>
            <Link href="/admin/items/new" className="hover:text-primary">
              Dish
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <span className="meta truncate max-w-[12rem] normal-case tracking-normal">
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
