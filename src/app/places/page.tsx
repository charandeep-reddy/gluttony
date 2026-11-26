import Link from "next/link";
import { Dices, Newspaper, Search, Users } from "lucide-react";
import { getPlacesDirectory } from "@/db/queries";
import { PlaceCard } from "@/components/place-card";
import { EmptyState } from "@/components/empty-state";
import { PlacesCityNav } from "@/components/places-city-nav";
import { CityPicker } from "@/components/city-picker";
import { getPublicFeed } from "@/db/feed";

export const metadata = {
  title: "Explore — Gluttony",
  description: "Browse places by city, save the ones you like and plan with friends.",
};

export default async function PlacesPage() {
  const [rows, latest] = await Promise.all([getPlacesDirectory(), getPublicFeed(1)]);

  const byCity = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byCity.get(row.cityName) ?? [];
    list.push(row);
    byCity.set(row.cityName, list);
  }

  const pickerCities = [...byCity.entries()].map(([name, list]) => ({
    slug: list[0]!.citySlug,
    name,
    state: list[0]!.cityState ?? null,
    count: list.length,
  }));

  const cityNav = [...byCity.entries()].map(([cityName, cityPlaces]) => ({
    name: cityName,
    slug: cityPlaces[0]!.citySlug,
  }));

  return (
    <main className="shell">
      <header className="mb-6">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Explore</h1>
        <form action="/search" role="search" className="mt-4">
          <label htmlFor="explore-q" className="sr-only">Search places, dishes and people</label>
          <div className="flex h-12 items-center gap-2 rounded-full bg-card px-4 shadow-[var(--shadow-tile)] focus-within:ring-2 focus-within:ring-ring/60">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              id="explore-q"
              name="q"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Search places, dishes, people"
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          <CityPicker cities={pickerCities} />
          {latest.length > 0 && (
            <Link href="/feed" className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-medium transition-colors hover:bg-accent">
              <Newspaper className="size-4" aria-hidden /> Latest
            </Link>
          )}
          <Link href="/pick" className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-medium transition-colors hover:bg-accent">
            <Dices className="size-4" aria-hidden /> Surprise me
          </Link>
          <Link href="/rooms/new" className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-medium transition-colors hover:bg-accent">
            <Users className="size-4" aria-hidden /> Plan with friends
          </Link>
        </div>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title="No places yet"
          description="The directory is empty right now. If you expected places here, check your connection and try again."
          action={{ href: "/rooms/new", label: "Start a plan anyway" }}
        />
      ) : (
        <>
          <PlacesCityNav cities={cityNav} />
          <div className="space-y-12">
            {[...byCity.entries()].map(([cityName, cityPlaces]) => (
              <section key={cityName} id={`city-${cityPlaces[0]!.citySlug}`} className="scroll-mt-32">
                <div className="section-head">
                  <Link href={`/${cityPlaces[0]!.citySlug}`} className="group min-w-0">
                    <h2 className="truncate text-2xl group-hover:text-primary sm:text-3xl">{cityName}</h2>
                  </Link>
                  <span className="chip shrink-0">
                    {cityPlaces.length} {cityPlaces.length === 1 ? "place" : "places"}
                  </span>
                </div>
                {cityPlaces[0]!.cityState && <p className="meta -mt-2 mb-4">{cityPlaces[0]!.cityState}</p>}
                <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  {cityPlaces.map(({ place, visitCount, rating }, index) => (
                    <li key={place.id} className="min-w-0">
                      <PlaceCard
                        place={place}
                        city={{ slug: cityPlaces[0]!.citySlug, name: cityName }}
                        visitCount={Number(visitCount)}
                        rating={rating.overall}
                        priority={index < 2}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
