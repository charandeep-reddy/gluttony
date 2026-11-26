"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { quickLogVisit } from "@/app/places/actions";
import { VISIBILITY_OPTIONS } from "@/components/save-visibility-button";
import { Button } from "@/components/ui/button";
import type { VisitVisibility } from "@/lib/visibility";

/**
 * One-tap "I've been here": pick who can see it and the visit is recorded.
 * Notes and ratings are optional and can be added afterwards.
 */
export function QuickVisitButton({
  placeId,
  loginNext,
  signedOut,
  className,
}: {
  placeId: number;
  loginNext: string;
  signedOut: boolean;
  className?: string;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [visitId, setVisitId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = () => {
    if (signedOut) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    setError(null);
    dialogRef.current?.showModal();
  };

  const pick = (visibility: VisitVisibility) => {
    startTransition(async () => {
      const res = await quickLogVisit(placeId, visibility);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setVisitId(res.visitId);
      dialogRef.current?.close();
    });
  };

  if (visitId !== null) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="chip-live h-11 px-4 text-sm">
          <Check className="size-4" aria-hidden /> Logged
        </span>
        <Link
          href={`/admin/visits/${visitId}/edit`}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Add a note
        </Link>
      </span>
    );
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={open} className={className}>
        <Check className="size-3.5" aria-hidden />
        I&apos;ve been here
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={`qv-title-${placeId}`}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl border border-border bg-card p-0 text-foreground shadow-[var(--shadow-lift)] backdrop:bg-background/70 sm:m-auto sm:max-w-sm sm:rounded-3xl"
      >
        <div className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div>
            <h2 id={`qv-title-${placeId}`} className="font-heading text-xl font-semibold">
              Who can see this visit?
            </h2>
            <p className="meta mt-1">You can add a note or rating afterwards. Visits are self-reported.</p>
          </div>
          <div className="space-y-2" role="group" aria-label="Who can see this visit">
            {VISIBILITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={pending}
                onClick={() => pick(opt.value)}
                className="tile flex min-h-14 w-full flex-col items-start justify-center p-3 text-left disabled:opacity-50"
              >
                <span className="text-sm font-semibold">{opt.label}</span>
                <span className="meta">{opt.hint}</span>
              </button>
            ))}
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <Button type="button" variant="ghost" onClick={() => dialogRef.current?.close()} className="w-full">
            Cancel
          </Button>
        </div>
      </dialog>
    </>
  );
}
