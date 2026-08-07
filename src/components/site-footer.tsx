import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/50 md:pb-0">
      <div className="shell flex flex-col items-start justify-between gap-3 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <p>Your food memory.</p>
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" aria-label="Legal">
          <Link href="/privacy" className="hover:text-primary">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-primary">
            Terms
          </Link>
          <span aria-hidden>·</span>
          <span>Eat · note · return</span>
        </nav>
      </div>
    </footer>
  );
}
