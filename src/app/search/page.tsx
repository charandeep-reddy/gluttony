import Link from "next/link";
import { Suspense } from "react";
import { search } from "@/db/search";
import { Rating } from "@/components/rating";
import { EmptyState } from "@/components/empty-state";
import { SearchForm } from "./form";

export const metadata = { title: "Search — Gluttony" };

function highlightExcerpt(text: string | null, term: string) {
  if (!text || !term) return null;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-sm bg-primary/20 px-0.5 font-medium text-primary">
        {text.slice(idx, idx + term.length)}
      </mark>
    </>
  );
}

const typeLabel = {
  city: "City",
  place: "Place",
  visit: "Visit",
  dish: "Dish",
};

function SearchResults({
  term,
  minRating,
  results,
  showResults,
}: {
  term: string;
  minRating: number;
  results: Awaited<ReturnType<typeof search>>;
  showResults: boolean;
}) {
  const types = [...new Set(results.map((r) => r.type))];

  if (!showResults) {
    return (
      <EmptyState
        className="mt-8 py-10 sm:mt-10 sm:py-14"
        title="Start typing"
        description="Look up dishes, places, cities, or words from your reviews."
      />
    );
  }

  if (results.length === 0) {
    return (
      <div aria-live="polite">
        <EmptyState
          className="mt-8 py-10 sm:mt-10 sm:py-14"
          title={`Nothing matched “${term}”`}
          description="Try a different spelling or remove filters."
        />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6 sm:mt-8 sm:space-y-8" aria-live="polite">
      <p className="meta line-clamp-2">
        {results.length} result{results.length !== 1 && "s"}
        {minRating > 0 ? ` · dishes ${minRating}+` : ""} for “{term}”
      </p>

      {types.map((type) => {
        const items = results.filter((r) => r.type === type);
        if (items.length === 0) return null;
        return (
          <section key={type}>
            <div className="section-head mb-3">
              <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                {typeLabel[type]}s
              </h2>
              <span className="chip shrink-0">{items.length}</span>
            </div>
            <ul className="space-y-2">
              {items.map((r, i) => (
                <li key={`${r.type}-${r.href}-${i}`} className="min-w-0">
                  <Link
                    href={r.href}
                    className="tile tile-lift flex min-w-0 items-start gap-3 p-3.5 sm:gap-4 sm:p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <p className="line-clamp-2 min-w-0 font-heading text-base font-semibold leading-snug sm:line-clamp-1 sm:text-lg">
                          {r.label}
                        </p>
                        <Rating value={r.rating ?? 0} size="compact" className="mt-0.5" />
                      </div>
                      <p className="meta mt-1 truncate">
                        {r.subtitle}
                        {r.price != null && (
                          <>
                            {" · "}
                            <span className="tabular-nums">₹{r.price}</span>
                          </>
                        )}
                      </p>
                      {r.matchExcerpt && (
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                          {highlightExcerpt(r.matchExcerpt, term)}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; r?: string }>;
}) {
  const sp = await searchParams;
  const term = sp.q ?? "";
  const minRating = Math.max(0, Number(sp.r) || 0);

  const results = await search(term, minRating);
  const showResults = term.trim().length > 0;

  return (
    <main className="shell">
      <header className="mb-4 sm:mb-6">
        <p className="meta mb-2">Find anything</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Search</h1>
      </header>

      <Suspense
        fallback={
          <div className="space-y-3">
            <div className="h-12 animate-pulse rounded-2xl bg-secondary" />
            <div className="flex gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 w-12 animate-pulse rounded-full bg-secondary" />
              ))}
            </div>
          </div>
        }
      >
        <SearchForm>
          <SearchResults
            term={term}
            minRating={minRating}
            results={results}
            showResults={showResults}
          />
        </SearchForm>
      </Suspense>
    </main>
  );
}
