import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { places, visits } from "@/db/schema";
import { getCityBySlug } from "@/db/queries";
import { placeHref } from "@/lib/links";

type PageProps = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  return {
    title: city
      ? `${city.name}${city.state ? `, ${city.state}` : ""} — Gluttony`
      : "City not found",
  };
}

export default async function CityPage({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();

  const rows = await db
    .select({ place: places, visitCount: sql<number>`count(${visits.id})` })
    .from(places)
    .leftJoin(visits, eq(visits.placeId, places.id))
    .where(eq(places.cityId, city.id))
    .groupBy(places.id)
    .orderBy(asc(places.name));

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/places">Places</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">{city.name}</span>
        </nav>
        {city.state && <p className="meta mb-2">{city.state}</p>}
        <h1 className="text-4xl sm:text-5xl">{city.name}</h1>
        <p className="meta mt-3">
          {rows.length} {rows.length === 1 ? "place" : "places"}
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="lede py-10">No places in {city.name} yet.</p>
      ) : (
        <ul className="pt-2">
          {rows.map(({ place, visitCount }, i) => (
            <li key={place.id}>
              <Link href={placeHref(city.slug, place.slug)} className="row group">
                <div className="flex min-w-0 gap-3 sm:gap-4">
                  <span className="meta w-6 shrink-0 pt-1 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base group-hover:text-primary sm:text-lg">{place.name}</p>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{place.address}</p>
                  </div>
                </div>
                <span className="meta shrink-0 pt-1">
                  {Number(visitCount)} {Number(visitCount) === 1 ? "visit" : "visits"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
