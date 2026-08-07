import Link from "next/link";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlacesByCity } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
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
            { label: "Places", href: "/places" },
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
          description="Add the first stop from the desk."
          action={{ href: "/admin/places/new", label: "Add a place" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {rows.map(({ place, visitCount, rating }) => (
            <li key={place.id} className="min-w-0">
              <Link href={placeHref(city.slug, place.slug)} className="tile tile-lift group flex h-full flex-col overflow-hidden">
                {place.image ? (
                  <MediaImage
                    src={place.image}
                    alt={place.name}
                    variant="card"
                    className="rounded-none rounded-t-2xl"
                  />
                ) : (
                  <MediaFallback label={place.name} className="rounded-none rounded-t-2xl" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
                  <div className="flex min-w-0 items-start justify-between gap-1.5">
                    <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-tight">
                      {place.name}
                    </p>
                    {rating.overall != null && <Rating value={rating.overall} size="compact" />}
                  </div>
                  <p className="line-clamp-1 text-xs text-muted-foreground sm:text-sm">{place.address}</p>
                  <p className="meta mt-auto pt-0.5">
                    {Number(visitCount)} {Number(visitCount) === 1 ? "visit" : "visits"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
