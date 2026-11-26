"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { VisitVisibility } from "@/lib/visibility";

type SaveState = {
  saved: boolean;
  visibility: VisitVisibility;
};

export const VISIBILITY_OPTIONS: {
  value: VisitVisibility;
  label: string;
  hint: string;
}[] = [
  {
    value: "public",
    label: "Public",
    hint: "On your profile — anyone can see it",
  },
  {
    value: "close_friends",
    label: "Close friends",
    hint: "Only people on your Close friends list",
  },
];

export function SaveVisibilityButton({
  label,
  savedLabel,
  dialogTitle,
  icon: Icon,
  savedIcon: SavedIcon,
  initiallySaved,
  initialVisibility = "public",
  loginNext,
  signedOut,
  onSave,
  onUnsave,
}: {
  label: string;
  /** Shown instead of `label` once saved, when given. */
  savedLabel?: string;
  dialogTitle: string;
  icon: LucideIcon;
  savedIcon: LucideIcon;
  initiallySaved: boolean;
  initialVisibility?: VisitVisibility;
  loginNext: string;
  signedOut: boolean;
  onSave: (visibility: VisitVisibility) => Promise<{ error?: string }>;
  onUnsave: () => Promise<{ error?: string }>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(initiallySaved);
  const [visibility, setVisibility] = useState<VisitVisibility>(initialVisibility);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [optimistic, applyOptimistic] = useOptimistic(
    { saved, visibility } satisfies SaveState,
    (_current: SaveState, next: SaveState) => next,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (menuOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [menuOpen]);

  if (signedOut) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(loginNext)}`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "md:h-9 md:px-3.5 md:text-sm",
        )}
      >
        <Icon className="size-3.5" />
        {label}
      </Link>
    );
  }

  const openMenu = () => {
    setError(null);
    setMenuOpen(true);
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const pickVisibility = (vis: VisitVisibility) => {
    startTransition(async () => {
      applyOptimistic({ saved: true, visibility: vis });
      setError(null);
      const res = await onSave(vis);
      if (res.error) {
        setError(res.error);
        applyOptimistic({ saved, visibility });
        return;
      }
      setSaved(true);
      setVisibility(vis);
      setMenuOpen(false);
    });
  };

  const remove = () => {
    startTransition(async () => {
      applyOptimistic({ saved: false, visibility });
      setError(null);
      const res = await onUnsave();
      if (res.error) {
        setError(res.error);
        applyOptimistic({ saved: true, visibility });
        return;
      }
      setSaved(false);
      setMenuOpen(false);
    });
  };

  const ActiveIcon = optimistic.saved ? SavedIcon : Icon;

  return (
    <>
      <div className="inline-flex flex-col gap-1">
        <Button
          type="button"
          variant={optimistic.saved ? "default" : "outline"}
          disabled={pending}
          onClick={openMenu}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          className="md:h-9 md:px-3.5 md:text-sm"
        >
          <ActiveIcon className="size-3.5" />
          {optimistic.saved && savedLabel ? savedLabel : label}
        </Button>
        {error && !menuOpen && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <dialog
        ref={dialogRef}
        className="m-auto w-[min(100%,22rem)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-[var(--shadow-lift)] backdrop:bg-background/70 backdrop:backdrop-blur-sm"
        onClose={closeMenu}
        onCancel={(e) => {
          e.preventDefault();
          closeMenu();
        }}
      >
        <div className="space-y-5 p-5">
          <div>
            <p className="meta mb-1">{label}</p>
            <h2 className="font-heading text-xl font-semibold sm:text-2xl">{dialogTitle}</h2>
          </div>

          <div className="space-y-2" role="group" aria-label={dialogTitle}>
            {VISIBILITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={pending}
                onClick={() => pickVisibility(opt.value)}
                className={cn(
                  "tile flex w-full items-start gap-3 p-3 text-left transition-all disabled:opacity-50",
                  optimistic.saved &&
                    optimistic.visibility === opt.value &&
                    "ring-2 ring-primary/70",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{opt.label}</span>
                  <span className="meta mt-0.5 block normal-case tracking-normal">
                    {opt.hint}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {optimistic.saved ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                className="text-destructive hover:text-destructive"
                onClick={remove}
              >
                Remove
              </Button>
            ) : (
              <span />
            )}
            <Button type="button" variant="outline" size="sm" onClick={closeMenu}>
              Cancel
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
