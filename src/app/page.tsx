import Link from "next/link";
import { getHomeData } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { Rating } from "@/components/rating";

export const revalidate = 60;

export default async function Home() {
  const { cities: cityRows, recentVisits, stats } = await getHomeData();

  return (
    <main className="shell">
      <section className="border-b-2 border-foreground pb-8 pt-2">
        <p className="meta mb-4">Vol. 01 · Food journal</p>
        <h1 className="max-w-[14ch] text-[2.6rem] leading-[1.05] sm:text-5xl">
          What I ate, where I ate it.
        </h1>
        <p className="lede mt-5 max-w-md">
          Notes from tables across a few cities. Places, visits, dishes — kept short so the next meal is easier to choose.
        </p>
      </section>

      <section className="grid grid-cols-3 gap-px border-b border-border bg-border py-0">
        {[
          { label: "Places", value: stats.places },
          { label: "Visits", value: stats.visits },
          { label: "Dishes", value: stats.items },
        ].map((stat) => (
          <div key={stat.label} className="bg-background px-3 py-5 sm:px-4">
            <p className="font-mono text-2xl tabular-nums sm:text-3xl">{stat.value}</p>
            <p className="meta mt-1">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="py-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl">Cities</h2>
          <Link href="/places" prefetch={false} className="meta hover:text-primary">
            All places →
          </Link>
        </div>
        <ul>
          {cityRows.map((city) => (
            <li key={city.id}>
              <Link href={`/${city.slug}`} className="row group">
                <div>
                  <p className="text-lg leading-tight group-hover:text-primary sm:text-xl">{city.name}</p>
                  {city.state && <p className="meta mt-1">{city.state}</p>}
                </div>
                <span className="meta shrink-0 pt-1">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="pb-4">
        <h2 className="mb-4 text-2xl sm:text-3xl">Recent visits</h2>
        {recentVisits.length === 0 ? (
          <p className="lede">No visits logged yet.</p>
        ) : (
          <ul>
            {recentVisits.map(({ visit, place, city }) => (
              <li key={visit.id}>
                <Link href={`${placeHref(city.slug, place.slug)}/visits/${visit.id}`} className="row group">
                  <div className="min-w-0">
                    <p className="truncate text-base group-hover:text-primary sm:text-lg">{place.name}</p>
                    <p className="meta mt-1">
                      {city.name}
                      {" · "}
                      {new Date(visit.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    {visit.review && (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{visit.review}</p>
                    )}
                  </div>
                  {visit.rating > 0 && <Rating value={visit.rating} className="pt-0.5" />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
