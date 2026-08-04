"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Home, MapPin, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Collapses "Log a visit" / "Log a meal" into one hero CTA. */
export function LogFoodMenu({ className }: { className?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const rootRef = useRef<HTMLDivElement>(null);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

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

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(buttonVariants({ variant: "ghost" }), "w-full justify-center sm:w-auto")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Plus className="size-4" />
        Log food
        <ChevronDown
          className={cn("size-3.5 opacity-60 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute left-0 top-[calc(100%+0.35rem)] z-50 min-w-[12rem] overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-[var(--shadow-lift)] sm:left-auto sm:right-0"
        >
          <Link
            href="/admin/visit/new"
            role="menuitem"
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary"
            onClick={() => setOpen(false)}
          >
            <MapPin className="size-3.5 opacity-70" aria-hidden />
            Log a visit
            <span className="ml-auto text-xs text-muted-foreground">at a place</span>
          </Link>
          <Link
            href="/admin/meal/new"
            role="menuitem"
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary"
            onClick={() => setOpen(false)}
          >
            <Home className="size-3.5 opacity-70" aria-hidden />
            Log a meal
            <span className="ml-auto text-xs text-muted-foreground">cooked or ordered</span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
