import { search } from "@/db/search";
import { SearchClient } from "./form";

export const metadata = {
  title: "Search — Gluttony",
  description: "Find palates and places — people, restaurants and dishes on Gluttony.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; r?: string }>;
}) {
  const sp = await searchParams;
  const term = sp.q ?? "";
  const minRating = Math.max(0, Number(sp.r) || 0);
  const initialResults = await search(term, minRating);

  return (
    <main className="shell">
      <header className="mb-4 sm:mb-6">
        <p className="meta mb-2">Find palates & places</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Search</h1>
      </header>

      <SearchClient
        initialQuery={term}
        initialRating={minRating}
        initialResults={initialResults}
      />
    </main>
  );
}
