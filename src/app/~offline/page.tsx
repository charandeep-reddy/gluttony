import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <WifiOff className="size-6" aria-hidden />
      </div>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">You’re offline</h1>
      <p className="lede mt-2 max-w-sm">
        Gluttony needs a connection for places, visits, and rooms. Reconnect and try again.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        Back home
      </Link>
    </main>
  );
}
