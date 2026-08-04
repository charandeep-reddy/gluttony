"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/form/fields";
import { deleteMyAccount } from "./actions";

export function DeleteAccountSection({ username }: { username: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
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

  const close = () => {
    setOpen(false);
    setConfirm("");
    setError(null);
  };

  return (
    <section id="danger-zone" className="scroll-mt-32 space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-destructive sm:text-3xl">
          Danger zone
        </h2>
        <p className="lede mt-2 max-w-md">
          Permanently delete @{username}, your invite groups, rooms you host, and your votes.
          The food journal is not affected.
        </p>
      </div>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Delete account
      </Button>

      <dialog
        ref={dialogRef}
        className="m-auto w-[min(100%,24rem)] rounded-2xl border border-border bg-card p-0 text-foreground shadow-[var(--shadow-lift)] backdrop:bg-background/70 backdrop:backdrop-blur-sm"
        onClose={close}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <form
          className="space-y-5 p-5"
          action={(fd) => {
            setError(null);
            startTransition(async () => {
              try {
                await deleteMyAccount(fd);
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
                setError(err instanceof Error ? err.message : "Could not delete account.");
              }
            });
          }}
        >
          <div>
            <p className="meta mb-2">Delete account</p>
            <h2 className="font-heading text-xl font-semibold sm:text-2xl">
              This can’t be undone
            </h2>
            <p className="lede mt-3">
              Removes your login, profile, groups, memberships, votes, and every room you host.
              Type <span className="font-mono font-medium text-foreground">delete</span> to
              confirm.
            </p>
          </div>
          <Field label='Type "delete"'>
            <FieldInput
              name="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
              disabled={pending}
              placeholder="delete"
              required
            />
          </Field>
          <FormError message={error ?? undefined} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              disabled={pending || confirm.trim().toLowerCase() !== "delete"}
            >
              {pending ? "Deleting…" : "Delete forever"}
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
