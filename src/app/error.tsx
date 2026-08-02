"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function Error({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="shell flex flex-1 flex-col items-center justify-center py-20 text-center">
      <p className="meta mb-3">Server error</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Something broke.</h1>
      <p className="lede mx-auto mt-4 max-w-md">
        {error.message ? (
          <>
            <code className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs text-primary">
              {error.message}
            </code>
            <br />
          </>
        ) : null}
        Try reloading. If it keeps happening, check the server logs.
      </p>
      <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "mt-8")}>
        Back home
      </Link>
    </main>
  );
}
