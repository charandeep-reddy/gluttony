import { notFound } from "next/navigation";
import { getCityBySlug, getPlacesByCity } from "@/db/queries";
import { PlaceCard } from "@/components/place-card";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";
import { AdminEditLink } from "@/components/admin/admin-edit-link";
import { canEdit } from "@/lib/auth";

type PageProps = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "City not found" };
  const label = city.state ? `${city.name}, ${city.state}` : city.name;
  return {
    title: `${label} — Gluttony`,
    description: `Places, visits and dishes logged in ${label} on Gluttony.`,
    openGraph: {
      title: `${label} — Gluttony`,
      description: `Places, visits and dishes logged in ${label} on Gluttony.`,
    },
  };
}

export default async function CityPage({ params }: PageProps) {
  const { city: citySlug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();

  const [rows, showEdit] = await Promise.all([getPlacesByCity(city.id), canEdit()]);

  return (
    <main className="shell">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Explore", href: "/places" },
            { label: city.name },
          ]}
        />
        {city.state && <p className="meta mb-2">{city.state}</p>}
        <div className="flex flex-wrap items-end gap-3">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{city.name}</h1>
          <span className="chip mb-1.5">
            {rows.length} {rows.length === 1 ? "place" : "places"}
          </span>
          {showEdit && <AdminEditLink href={`/admin/cities/${city.id}/edit`} allowed className="mb-1.5" />}
        </div>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title={`No places in ${city.name} yet`}
          description="Nothing has been added here yet. You can still start a plan with your own choices."
          action={{ href: "/rooms/new", label: "Start a plan" }}
          secondaryAction={{ href: "/places", label: "Back to Explore" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {rows.map(({ place, visitCount, rating }, index) => (
            <li key={place.id} className="min-w-0">
              <PlaceCard
                place={place}
                city={{ slug: city.slug, name: city.name }}
                visitCount={Number(visitCount)}
                rating={rating.overall}
                priority={index < 2}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
