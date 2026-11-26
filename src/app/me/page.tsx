import Link from "next/link";
import { redirect } from "next/navigation";
import { Compass, Plus } from "lucide-react";
import { getProfile, getUser } from "@/lib/auth";
import { listUserSavedPlaces } from "@/db/saved-places";
import { listUserVisitedPlaces } from "@/db/your-city";
import { getPersonalizedHome, getPlacesDirectory } from "@/db/queries";
import { getProfilesByUserIds } from "@/db/social";
import { FeedSection, SavedItemsGrid } from "./sections";
import { profileHref, logVisitHref } from "@/lib/links";
import { visibilityLabel } from "@/lib/visibility";
import { PlaceCard } from "@/components/place-card";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Your city — Gluttony",
  description: "Places you saved for later and places you've been.",
};

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function YourCityPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/me");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/onboarding/username");

  const [saved, visited, directory, personal] = await Promise.all([
    listUserSavedPlaces(user.id),
    listUserVisitedPlaces(user.id),
    getPlacesDirectory(),
    getPersonalizedHome(user.id),
  ]);
  const authorIds = [
    ...new Set(personal.feed.map((f) => f.visit.userId).filter((id): id is string => !!id)),
  ];
  const authorMap = await getProfilesByUserIds(authorIds);

  // Per city: distinct places you logged a visit at, out of places in the directory.
  const progress = [...new Map(directory.map((r) => [r.citySlug, r.cityName])).entries()]
    .map(([slug, name]) => ({
      slug,
      name,
      total: directory.filter((r) => r.citySlug === slug).length,
      been: visited.filter((v) => v.city.slug === slug).length,
    }))
    .filter((c) => c.been > 0);
  const visitEntries = visited.reduce((n, v) => n + v.visitCount, 0);

  return (
    <main className="shell">
      <header className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Your city</h1>
        <p className="lede mt-3 max-w-md">Places you want to try, and places you&apos;ve been.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/places" className={cn(buttonVariants(), "h-11")}>
            <Compass className="size-4" aria-hidden /> Explore places
          </Link>
          <Link href={profileHref(profile.username)} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
            Your profile
          </Link>
        </div>
      </header>

      {progress.map((c) => (
        <section key={c.slug} aria-label={`${c.name} progress`} className="tile mb-8 p-4 sm:p-5">
          <p className="font-heading text-lg font-semibold">
            {c.been} of {c.total} {c.total === 1 ? "place" : "places"} in {c.name}
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={c.total}
            aria-valuenow={c.been}
            aria-label={`Places in ${c.name} you have logged a visit at`}
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (c.been / c.total) * 100)}%` }} />
          </div>
          <p className="meta mt-2">Based on the visits you logged. Self-reported, not location-checked.</p>
        </section>
      ))}

      <section aria-labelledby="saved-h">
        <div className="section-head">
          <h2 id="saved-h" className="text-2xl sm:text-3xl">Saved for later</h2>
          {saved.length > 0 && (
            <span className="chip">
              {saved.length} {saved.length === 1 ? "place" : "places"}
            </span>
          )}
        </div>
        {saved.length === 0 ? (
          <EmptyState
            title="Nothing saved yet"
            description="Open any place and tap Save for later. You choose who can see it."
            action={{ href: "/places", label: "Explore places" }}
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {saved.map(({ saved: row, place, city }, index) => (
              <li key={place.id} className="min-w-0">
                <PlaceCard
                  place={place}
                  city={{ slug: city.slug, name: city.name }}
                  badge={visibilityLabel(row.visibility)}
                  priority={index < 2}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="been-h" className="mt-12">
        <div className="section-head">
          <h2 id="been-h" className="text-2xl sm:text-3xl">Places you&apos;ve been</h2>
          {visited.length > 0 && (
            <span className="chip">
              {visited.length} {visited.length === 1 ? "place" : "places"} · {visitEntries}{" "}
              {visitEntries === 1 ? "visit" : "visits"}
            </span>
          )}
        </div>
        <p className="meta -mt-2 mb-4">
          Self-reported: a place appears here when you log a visit. Gluttony doesn&apos;t check your location.
        </p>
        {visited.length === 0 ? (
          <EmptyState
            title="No visits logged yet"
            description="After you go somewhere, log it from the place page. Notes and ratings are optional."
            action={{ href: "/places", label: "Find a place" }}
            secondaryAction={{ href: logVisitHref(), label: "Log a visit" }}
          />
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {visited.map(({ place, city, visitCount, lastVisit, hasPrivate }) => (
                <li key={place.id} className="min-w-0">
                  <PlaceCard
                    place={place}
                    city={{ slug: city.slug, name: city.name }}
                    badge={hasPrivate ? "Some visits: Close friends" : undefined}
                    note={`${visitCount} ${visitCount === 1 ? "visit" : "visits"} · last ${dateFmt.format(lastVisit)}`}
                  />
                </li>
              ))}
            </ul>
            <Link href={logVisitHref()} className={cn(buttonVariants({ variant: "outline" }), "mt-5 h-11")}>
              <Plus className="size-4" aria-hidden /> Log another visit
            </Link>
          </>
        )}
      </section>

      <SavedItemsGrid savedItems={personal.savedItems} username={profile.username} />
      <FeedSection feed={personal.feed} authorMap={authorMap} />
    </main>
  );
}
