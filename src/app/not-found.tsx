import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell flex flex-1 flex-col justify-center py-20">
      <p className="meta mb-3">404</p>
      <h1 className="text-4xl sm:text-5xl">Nothing here.</h1>
      <p className="lede mt-4 max-w-sm">
        That city, place, visit, or dish isn&apos;t in the journal.
      </p>
      <Link
        href="/"
        className="mt-8 w-fit border-b-2 border-foreground pb-0.5 font-mono text-[11px] uppercase tracking-[0.16em] hover:text-primary hover:border-primary"
      >
        Back home
      </Link>
    </main>
  );
}
