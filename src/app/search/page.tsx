import Link from "next/link";
import { Suspense } from "react";
import { search } from "@/db/search";
import { Rating } from "@/components/rating";
import { SearchForm } from "./form";

export const metadata = { title: "Search — Gluttony" };

function highlightExcerpt(text: string | null, term: string) {
  if (!text || !term) return null;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-transparent font-medium text-primary underline decoration-primary/30 underline-offset-2">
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

const typeColor = {
  city: "text-chart-4",
  place: "text-chart-2",
  visit: "text-primary",
  dish: "text-chart-3",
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
      <Suspense>
        <SearchForm />
      </Suspense>

      {!showResults && (
        <div className="py-16 text-center">
          <p className="meta">Start typing to search</p>
          <p className="lede mt-3 max-w-xs mx-auto">
            Look up dishes, places, cities, or words from your reviews.
          </p>
        </div>
      )}

      {showResults && results.length === 0 && (
        <div className="py-16 text-center">
          <p className="meta">Nothing matched &ldquo;{term}&rdquo;</p>
          <p className="lede mt-3 max-w-xs mx-auto">Try a different spelling or remove filters.</p>
        </div>
      )}

      {showResults && results.length > 0 && (
        <div className="mt-8">
          <p className="meta mb-5">
            {results.length} result{results.length !== 1 && "s"} for &ldquo;{term}&rdquo;
          </p>

          {types.map((type) => {
            const items = results.filter((r) => r.type === type);
            if (items.length === 0) return null;
            return (
              <section key={type} className="mb-6">
                <p className={`meta mb-3 ${typeColor[type]}`}>{typeLabel[type]}s</p>
                <ul>
                  {items.map((r, i) => (
                    <li key={i}>
                      <Link href={r.href} className="row group">
                        <div className="min-w-0">
                          <p className="truncate text-base group-hover:text-primary sm:text-lg">
                            {r.label}
                          </p>
                          <p className="meta mt-1">
                            {r.subtitle}
                            {r.price != null && (
                              <>
                                {" · "}
                                <span className="normal-case tracking-normal">₹{r.price}</span>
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
