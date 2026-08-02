import Link from "next/link";
import { notFound } from "next/navigation";
import { getCityBySlug, getPlacesByCity } from "@/db/queries";
import { placeHref } from "@/lib/links";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { Rating } from "@/components/rating";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";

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

  const rows = await getPlacesByCity(city.id);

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
        </div>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title={`No places in ${city.name} yet`}
          description="Add the first stop from the desk."
          action={{ href: "/admin/places/new", label: "Add a place" }}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ place, visitCount, rating }) => (
            <li key={place.id}>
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
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-heading text-lg font-semibold leading-tight group-hover:text-primary">
                      {place.name}
                    </p>
                    {rating.overall != null && <Rating value={rating.overall} showValue={false} />}
                  </div>
                  <p className="line-clamp-1 text-sm text-muted-foreground">{place.address}</p>
                  <p className="meta mt-auto pt-1">
                    {Number(visitCount)} {Number(visitCount) === 1 ? "visit" : "visits"}
                    {rating.overall != null && (
                      <>
                        {" · "}
                        <span className="tabular-nums">{rating.overall}</span>
                      </>
                    )}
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
