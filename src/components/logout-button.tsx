"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/login/actions";

export function LogoutButton({
  variant = "outline",
  size = "default",
  className,
  label = "Log out",
}: {
  variant?: "outline" | "ghost" | "default";
  size?: "default" | "sm";
  className?: string;
  label?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const close = () => setOpen(false);

  const ask = () => setOpen(true);

  const confirm = () => {
    startTransition(async () => {
      try {
        await logout();
      } catch (err) {
        // Next.js redirect() throws; rethrow so navigation proceeds.
        if (
          err &&
          typeof err === "object" &&
          "digest" in err &&
          String((err as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
        ) {
          throw err;
        }
      }
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={ask}
      >
        {label}
      </Button>

      <dialog
        ref={dialogRef}
        className="m-auto w-[min(100%,22rem)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-[var(--shadow-lift)] backdrop:bg-background/70 backdrop:backdrop-blur-sm"
        onClose={close}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="space-y-5 p-5">
          <div>
            <p className="meta mb-2">Account</p>
            <h2 className="font-heading text-xl font-semibold sm:text-2xl">Log out?</h2>
            <p className="lede mt-3">
              You’ll need to sign in again to open rooms, log visits, or change settings.
            </p>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={close}
              className="min-h-11 w-full sm:w-auto"
            >
              Stay signed in
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={confirm}
              className="min-h-11 w-full sm:w-auto"
            >
              {pending ? "Logging out…" : "Log out"}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
