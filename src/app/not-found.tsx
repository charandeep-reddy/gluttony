import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <main className="shell flex flex-1 flex-col items-center justify-center py-20 text-center">
      <p className="meta mb-3">404</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Nothing here.</h1>
      <p className="lede mx-auto mt-4 max-w-sm">
        That city, place, visit, or dish isn&apos;t in the journal.
      </p>
      <Link href="/" className={cn(buttonVariants(), "mt-8")}>
        Back home
      </Link>
    </main>
  );
}
