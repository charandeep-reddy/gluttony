import Link from "next/link";
import { Dices, Plus, Users } from "lucide-react";
import { getHomeData } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { Rating } from "@/components/rating";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default async function Home() {
  const { cities: cityRows, recentVisits, stats } = await getHomeData();

  return (
    <main className="shell">
      <section className="relative overflow-hidden rounded-3xl bg-card px-5 py-8 shadow-[var(--shadow-tile)] sm:px-8 sm:py-10">
        <div
          className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-primary/15 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-10 size-48 rounded-full bg-live/10 blur-3xl"
          aria-hidden
        />
        <p className="meta mb-3 relative">Food journal</p>
        <h1 className="relative max-w-[16ch] font-heading text-[2.4rem] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
          What I ate, where I ate it.
        </h1>
        <p className="lede relative mt-4 max-w-md">
          Short notes from tables you trust. When nobody can decide — spin or start a room.
        </p>
        <div className="relative mt-7 flex flex-wrap gap-2.5">
          <Link href="/pick" className={cn(buttonVariants())}>
            <Dices className="size-4" />
            Pick tonight
          </Link>
          <Link href="/rooms" className={cn(buttonVariants({ variant: "outline" }))}>
            <Users className="size-4" />
            Start a room
          </Link>
          <Link href="/admin/visit/new" className={cn(buttonVariants({ variant: "ghost" }))}>
            <Plus className="size-4" />
            Log a visit
          </Link>
        </div>
      </section>

      <section className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: "Places", value: stats.places },
          { label: "Visits", value: stats.visits },
          { label: "Dishes", value: stats.items },
        ].map((stat) => (
          <div key={stat.label} className="tile rounded-2xl px-3 py-4 text-center sm:px-4 sm:py-5">
            <p className="font-mono text-2xl font-medium tabular-nums sm:text-3xl">{stat.value}</p>
            <p className="meta mt-1">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Cities</h2>
          <Link href="/places" prefetch={false} className="text-sm font-medium text-primary hover:underline">
            All places →
          </Link>
        </div>
        {cityRows.length === 0 ? (
          <EmptyState
            title="No cities yet"
            description="Add a city from the desk to start the journal."
            action={{ href: "/admin/cities/new", label: "Add a city" }}
          />
        ) : (
          <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
            {cityRows.map((city) => (
              <li key={city.id} className="min-w-[70%] snap-start sm:min-w-0">
                <Link href={`/${city.slug}`} className="tile tile-lift block p-5">
                  <p className="font-heading text-xl font-semibold tracking-tight">{city.name}</p>
                  {city.state && <p className="meta mt-1.5">{city.state}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 pb-2">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Recent visits</h2>
        </div>
        {recentVisits.length === 0 ? (
          <EmptyState
            title="Nothing logged yet"
            description="Your next meal note starts at the desk."
            action={{ href: "/admin/visit/new", label: "Log a visit" }}
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {recentVisits.map(({ visit, place, city }) => (
              <li key={visit.id}>
                <Link
                  href={`${placeHref(city.slug, place.slug)}/visits/${visit.id}`}
                  className="tile tile-lift group flex h-full flex-col overflow-hidden"
                >
                  {place.image ? (
                    <MediaImage src={place.image} alt={place.name} variant="card" className="rounded-none rounded-t-2xl" />
                  ) : (
                    <MediaFallback label={place.name} className="rounded-none rounded-t-2xl" />
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-heading text-lg font-semibold group-hover:text-primary">
                          {place.name}
                        </p>
                        <p className="meta mt-1">
                          {city.name}
                          {" · "}
                          {new Date(visit.date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      {visit.rating > 0 && <Rating value={visit.rating} />}
                    </div>
                    {visit.review && (
                      <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{visit.review}</p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
