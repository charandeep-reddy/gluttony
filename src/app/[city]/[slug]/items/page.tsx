import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { items, places, visits } from "@/db/schema";
import { getCityBySlug, getPlaceByCityIdSlug } from "@/db/queries";
import { itemHref, placeHref } from "@/lib/links";
import { Rating } from "@/components/rating";

type PageProps = { params: Promise<{ city: string; slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };
  return { title: `Dishes — ${place.name}` };
}

export default async function PlaceItemsPage({ params }: PageProps) {
  const { city: citySlug, slug } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const rows = await db
    .select({ item: items, visitId: visits.id, visitDate: visits.date })
    .from(items)
    .innerJoin(visits, eq(items.visitId, visits.id))
    .innerJoin(places, eq(visits.placeId, places.id))
    .where(and(eq(places.cityId, city.id), eq(places.slug, slug.toLowerCase())))
    .orderBy(desc(visits.date), desc(items.createdAt));

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href={`/${city.slug}`}>{city.name}</Link>
          <span className="mx-2 text-border">/</span>
          <Link href={placeHref(city.slug, place.slug)}>{place.name}</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">Dishes</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">All dishes</h1>
        <p className="lede mt-3">Everything logged at {place.name}, across every visit.</p>
      </header>

      {rows.length === 0 ? (
        <p className="lede py-10">No dishes entered yet.</p>
      ) : (
        <ul className="pt-2">
          {rows.map(({ item, visitId, visitDate }) => (
            <li key={item.id}>
              <Link
                href={itemHref(city.slug, place.slug, visitId, item.id)}
                className="row group"
              >
                <div className="min-w-0">
                  <p className="truncate text-base group-hover:text-primary sm:text-lg">{item.name}</p>
                  <p className="meta mt-1">
                    {visitDate.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {item.price != null && (
                      <>
                        {" · "}
                        <span className="normal-case tracking-normal">₹{item.price}</span>
                      </>
                    )}
                  </p>
                  {item.review && (
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                      {item.review}
                    </p>
                  )}
                </div>
                <Rating value={item.rating} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
