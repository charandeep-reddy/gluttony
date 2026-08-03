import Link from "next/link";
import { canEdit } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Server-only edit affordance for ADMIN_EMAILS. Guests get null (no client JS). */
export async function AdminEditLink({
  href,
  className,
  /** Pass result of a parallel `canEdit()` to avoid a sequential auth wait. */
  allowed,
}: {
  href: string;
  className?: string;
  allowed?: boolean;
}) {
  const ok = allowed ?? (await canEdit());
  if (!ok) return null;

  return (
    <Link
      href={href}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
    >
      Edit
    </Link>
  );
}
