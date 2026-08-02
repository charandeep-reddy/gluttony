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
      {text.slice(idx + term.length)}
    </>
  );
}

const typeLabel = {
  city: "City",
  place: "Place",
  visit: "Visit",
  dish: "Dish",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; r?: string; max?: string; min?: string }>;
}) {
  const sp = await searchParams;
  const term = sp.q ?? "";
  const minRating = Math.max(0, Number(sp.r) || 0);
  const maxPrice = Number(sp.max) || 0;
  const minPrice = Number(sp.min) || 0;

  const results = await search(term, minRating, maxPrice, minPrice);
  const showResults = term.trim().length > 0;

  const types = [...new Set(results.map((r) => r.type))];

  return (
    <main className="shell">
      <header className="mb-6">
        <p className="meta mb-2">Find anything</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Search</h1>
      </header>

      <Suspense>
        <SearchForm />
      </Suspense>

      {!showResults && (
        <EmptyState
          className="mt-10"
          title="Start typing"
          description="Look up dishes, places, cities, or words from your reviews."
        />
      )}

      {showResults && results.length === 0 && (
        <EmptyState
          className="mt-10"
          title={`Nothing matched “${term}”`}
          description="Try a different spelling or remove filters."
        />
      )}

      {showResults && results.length > 0 && (
        <div className="mt-8 space-y-8">
          <p className="meta">
            {results.length} result{results.length !== 1 && "s"} for “{term}”
          </p>

          {types.map((type) => {
            const items = results.filter((r) => r.type === type);
            if (items.length === 0) return null;
            return (
              <section key={type}>
                <p className="meta mb-3">{typeLabel[type]}s</p>
                <ul className="space-y-2">
                  {items.map((r, i) => (
                    <li key={i}>
                      <Link href={r.href} className="tile tile-lift flex items-start justify-between gap-4 p-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="chip">{typeLabel[r.type]}</span>
                            <p className="truncate font-heading text-lg font-semibold">{r.label}</p>
                          </div>
                          <p className="meta mt-2">
                            {r.subtitle}
                            {r.price != null && (
                              <>
                                {" · "}
                                <span className="tabular-nums">₹{r.price}</span>
                              </>
                            )}
                          </p>
                          {r.matchExcerpt && (
                            <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                              {highlightExcerpt(r.matchExcerpt, term)}
                            </p>
                          )}
                        </div>
                        <Rating value={r.rating ?? 0} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
