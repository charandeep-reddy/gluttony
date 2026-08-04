"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function OfflineActions() {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <Link href="/" className={cn(buttonVariants())}>
        Back home
      </Link>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        Try again
      </button>
    </div>
  );
}
