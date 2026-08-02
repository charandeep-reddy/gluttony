import Link from "next/link";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

export type Crumb = {
  label: string;
  href?: string;
};

export function PathCrumbs({
  items,
  className,
}: {
  items: Crumb[];
  className?: string;
}) {
  return (
    <nav className={cn("crumb mb-4", className)} aria-label="Breadcrumb">
      {items.map((item, i) => (
        <Fragment key={`${item.label}-${i}`}>
          {i > 0 && (
            <span className="crumb-sep" aria-hidden>
              ·
            </span>
          )}
          {item.href ? (
            <Link href={item.href} className="max-w-[10rem] truncate sm:max-w-none">
              {item.label}
            </Link>
          ) : (
            <span className="max-w-[12rem] truncate rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary sm:max-w-xs">
              {item.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
