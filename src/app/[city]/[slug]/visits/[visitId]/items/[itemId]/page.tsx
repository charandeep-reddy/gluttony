import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCityBySlug,
  getPlaceByCityIdSlug,
  getItemById,
  getVisitById,
} from "@/db/queries";
import { placeHref, visitHref } from "@/lib/links";
import { Rating } from "@/components/rating";

type PageProps = {
  params: Promise<{ city: string; slug: string; visitId: string; itemId: string }>;
};

export async function generateMetadata({ params }: PageProps) {
  const { city: citySlug, slug, itemId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) return { title: "Place not found" };
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) return { title: "Place not found" };
  const id = Number(itemId);
  const item = id && Number.isInteger(id) ? await getItemById(id) : null;
  return { title: item ? `${item.name} — ${place.name}` : "Item not found" };
}

export default async function ItemPage({ params }: PageProps) {
  const { city: citySlug, slug, visitId, itemId } = await params;
  const city = await getCityBySlug(citySlug);
  if (!city) notFound();
  const place = await getPlaceByCityIdSlug(city.id, slug);
  if (!place) notFound();

  const vId = Number(visitId);
  const iId = Number(itemId);
  if (!Number.isInteger(vId) || !Number.isInteger(iId)) notFound();

  const visit = await getVisitById(vId);
  if (!visit || visit.placeId !== place.id) notFound();

  const item = await getItemById(iId);
  if (!item || item.visitId !== visit.id) notFound();

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href={`/${city.slug}`}>{city.name}</Link>
          <span className="mx-2 text-border">/</span>
          <Link href={placeHref(city.slug, place.slug)}>{place.name}</Link>
          <span className="mx-2 text-border">/</span>
          <Link href={visitHref(city.slug, place.slug, visit.id)}>
            {visit.date.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </Link>
        </nav>

        <p className="meta mb-2">Dish note</p>
        <h1 className="text-4xl sm:text-5xl">{item.name}</h1>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4">
          {item.price != null && (
            <p className="font-mono text-lg tabular-nums">₹{item.price}</p>
          )}
          <Rating value={item.rating} size="md" />
          <p className="meta">
            {visit.date.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          {place.mapsUrl && (
            <a
              href={place.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="stamp hover:bg-primary hover:text-primary-foreground"
            >
              Open in Google Maps
            </a>
          )}
        </div>
      </header>

      {item.image && (
        <div className="border-b border-border py-6">
          <Image
            src={item.image}
            alt={item.name}
            width={800}
            height={500}
            className="aspect-[16/10] w-full border border-border object-cover"
          />
        </div>
      )}

      {item.review ? (
        <article className="py-8">
          <p className="meta mb-3">Note</p>
          <p className="max-w-prose text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-8">
            {item.review}
          </p>
        </article>
      ) : (
        <p className="lede py-8">No written note for this dish.</p>
      )}
    </main>
  );
}
