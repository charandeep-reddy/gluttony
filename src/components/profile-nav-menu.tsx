"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Settings, UserRound } from "lucide-react";
import { profileHref } from "@/lib/links";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";

export function ProfileNavMenu({
  username,
  displayName,
  className,
}: {
  username?: string | null;
  displayName?: string | null;
  className?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Close the menu when the route changes (adjust state during render, not in an effect).
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  const rootRef = useRef<HTMLDivElement>(null);

  const journalHref = username
    ? profileHref(username)
    : "/login?next=/onboarding/username";
  const settingsHref = "/profile";
  const onJournal = username ? isActive(pathname, journalHref) : false;
  const onSettings = pathname === "/profile" || pathname.startsWith("/profile/");

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!username) {
    return (
      <Link
        href={journalHref}
        className={className}
        aria-label="Sign in"
      >
        <UserRound className="size-4" />
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          className,
          (onJournal || onSettings) &&
            "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
        )}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {displayName ? (
          <UserAvatar name={displayName} size="sm" className="size-8" />
        ) : (
          <UserRound className="size-4" />
        )}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+0.35rem)] z-50 min-w-[11rem] overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-[var(--shadow-lift)]"
        >
          <Link
            href={journalHref}
            role="menuitem"
            className={cn(
              "flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary",
              onJournal && "text-primary",
            )}
            onClick={() => setOpen(false)}
          >
            <UserRound className="size-3.5 opacity-70" aria-hidden />
            Your profile
          </Link>
          <Link
            href="/admin"
            role="menuitem"
            className="flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary"
            onClick={() => setOpen(false)}
          >
            <LayoutGrid className="size-3.5 opacity-70" aria-hidden />
            Log a visit
          </Link>
          <Link
            href={settingsHref}
            role="menuitem"
            className={cn(
              "flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary",
              onSettings && "text-primary",
            )}
            onClick={() => setOpen(false)}
          >
            <Settings className="size-3.5 opacity-70" aria-hidden />
            Settings
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
