import Link from "next/link";
import { redirect } from "next/navigation";
import { Dices, Users } from "lucide-react";
import { getHomeData, getPersonalizedHome, getPlacesDirectory } from "@/db/queries";
import { getUser, getProfile } from "@/lib/auth";
import { getProfilesByUserIds } from "@/db/social";
import { placeHref, profileHref, visitHref } from "@/lib/links";
import { Rating } from "@/components/rating";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { EmptyState } from "@/components/empty-state";
import { SavedPlaceCard } from "@/components/saved-place-card";
import { SavedItemCard } from "@/components/saved-item-card";
import { PrefetchLikelyRoutes } from "@/components/prefetch-likely-routes";
import { listMyRooms } from "@/app/rooms/actions";
import { buttonVariants } from "@/components/ui/button";
import { VisitRowCard } from "@/components/visit-row-card";
import { cn } from "@/lib/utils";

export default async function Home() {
  const user = await getUser();
  if (user) {
    const profile = await getProfile(user.id);
    if (!profile) redirect("/onboarding/username");
    return <SignedInHome userId={user.id} username={profile.username} />;
  }

  return <GuestHome />;
}

async function DiscoveryIntro() {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-card px-6 py-9 shadow-[var(--shadow-tile)] sm:px-10 sm:py-12">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full bg-primary/15 blur-3xl" />
      <p className="meta relative mb-3">A little more to discover</p>
      <h1 className="relative max-w-[14ch] font-heading text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">Explore Anantapur.</h1>
      <p className="lede relative mt-4 max-w-md">Find places and experiences to enjoy, save ideas for later, and make plans with friends.</p>
      <div className="relative mt-7 flex flex-wrap gap-2.5">
        <Link href="/places#city-anantapur" className={cn(buttonVariants(), "justify-center")}>Explore places →</Link>
        <Link href="/pick" className={cn(buttonVariants({ variant: "outline" }), "justify-center")}><Dices className="size-4" /> Surprise me</Link>
      </div>
    </section>
  );
}

async function DiscoveryPlaces() {
  const rows = (await getPlacesDirectory()).filter((row) => row.citySlug === "anantapur").slice(0, 6);
  return (
    <>
      <section className="mt-10">
        <div className="section-head"><h2 className="text-2xl sm:text-3xl">Explore Anantapur</h2><Link href="/places" className="text-sm font-medium text-primary hover:underline">All cities →</Link></div>
        {rows.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{rows.map(({ place, citySlug, cityName }) => <li key={place.id}><SavedPlaceCard place={place} city={{ slug: citySlug, name: cityName }} /></li>)}</ul> : <EmptyState title="Anantapur is waiting" description="There are no Anantapur places in the directory yet. Explore the other cities while the local collection grows." action={{ href: "/places", label: "Browse all places" }} />}
      </section>
      <section className="tile mt-10 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div><p className="meta mb-1">Better together</p><h2 className="text-xl sm:text-2xl">Make a plan with friends</h2><p className="mt-1 text-sm text-muted-foreground">Add choices, share a link, and vote together. No account needed.</p></div>
        <Link href="/rooms/new" className={cn(buttonVariants({ variant: "outline" }))}><Users className="size-4" /> Start a room</Link>
      </section>
    </>
  );
}

async function GuestHome() {
  const { cities: cityRows, recentVisits, stats } = await getHomeData();

  return (
    <main className="shell">
      <PrefetchLikelyRoutes />
      <DiscoveryIntro />


      <DiscoveryPlaces />
      <RoomsStrip />

      <section className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: "Places", value: stats.places },
          { label: "Visits", value: stats.visits },
          { label: "Dishes", value: stats.items },
        ].map((stat) => (
          <div key={stat.label} className="tile rounded-2xl px-2 py-3.5 text-center sm:px-4 sm:py-5">
            <p className="font-mono text-xl font-medium tabular-nums sm:text-3xl">{stat.value}</p>
            <p className="meta mt-1">{stat.label}</p>
          </div>
        ))}
      </section>

      <CitiesStrip cityRows={cityRows} />
      <VisitGrid
        title="Recent visits"
        visits={recentVisits}
        emptyTitle="Nothing logged yet"
        emptyDescription="Your next meal note starts in the journal."
      />
    </main>
  );
}

async function SignedInHome({ userId, username }: { userId: string; username: string }) {
  const { cities: cityRows, myVisits, feed, savedPlaces, savedItems, stats } =
    await getPersonalizedHome(userId);

  const authorIds = [
    ...new Set(feed.map((f) => f.visit.userId).filter((id): id is string => !!id)),
  ];
  const authorMap = await getProfilesByUserIds(authorIds);

  return (
    <main className="shell">
      <PrefetchLikelyRoutes />
      <DiscoveryIntro />


      <DiscoveryPlaces />
      <RoomsStrip />

      <section className="mt-6 grid grid-cols-2 gap-3">
        {[
          { label: "Your visits", value: stats.visits, href: profileHref(username) },
          { label: "Places", value: stats.places, href: "/places" },
        ].map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="tile tile-lift rounded-2xl px-2 py-3.5 text-center sm:px-4 sm:py-5"
          >
            <p className="font-mono text-xl font-medium tabular-nums sm:text-3xl">{stat.value}</p>
            <p className="meta mt-1">{stat.label}</p>
          </Link>
        ))}
      </section>

      <FeedSection feed={feed} authorMap={authorMap} />

      <VisitGrid
        title="Your visits"
        visits={myVisits}
        emptyTitle="Nothing in your journal yet"
        emptyDescription="Log the next meal before you forget it."
      />

      <SavedPlacesGrid savedPlaces={savedPlaces} username={username} />
      <SavedItemsGrid savedItems={savedItems} username={username} />

      <CitiesStrip cityRows={cityRows} />
    </main>
  );
}

function FeedSection({
  feed,
  authorMap,
}: {
  feed: {
    visit: { id: number; date: Date; rating: number; review: string | null; userId: string | null };
    place: { name: string; slug: string; image: string | null };
    city: { name: string; slug: string };
  }[];
  authorMap: Map<string, { username: string; displayName: string }>;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">From people you follow</h2>
      </div>
      {feed.length === 0 ? (
        <EmptyState
          title="Follow someone"
          description="Search for someone by username — their public notes show up here. Close friends notes appear if they listed you."
          action={{ href: "/search", label: "Search people" }}
          secondaryAction={{ href: "/rooms", label: "Open rooms" }}
        />
      ) : (
        <ul className="space-y-3">
          {feed.map(({ visit, place, city }) => {
            const author = visit.userId ? authorMap.get(visit.userId) : null;
            const dateLabel = new Date(visit.date).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            });
            const visitUrl = visitHref(city.slug, place.slug, visit.id);
            return (
              <li key={`${visit.id}-${visit.userId}`}>
                <VisitRowCard
                  href={visitUrl}
                  placeName={place.name}
                  placeImage={place.image}
                  rating={visit.rating}
                  review={visit.review}
                  meta={
                    author
                      ? `@${author.username} · ${city.name} · ${dateLabel}`
                      : `${city.name} · ${dateLabel}`
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * Rooms this visitor can walk straight back into. Rendered for guests too —
 * after voting through a shared link, this is the only thread back to it.
 */
async function RoomsStrip() {
  const rooms = (await listMyRooms()).slice(0, 4);
  if (rooms.length === 0) return null;

  return (
    <section className="mt-6">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Your rooms</h2>
        <Link href="/rooms" className="text-sm font-medium text-primary hover:underline">
          All rooms →
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rooms.map(({ room, role }) => (
          <li key={room.id}>
            <Link href={`/rooms/${room.code}`} prefetch className="tile tile-lift block p-4 sm:p-5">
              <p className="truncate font-heading text-lg font-semibold">{room.title}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className={room.status === "open" ? "chip-live" : "chip"}>
                  {room.status === "open" ? "Open · voting" : "Closed"}
                </span>
                <span className="chip">
                  {role === "host" ? "Hosting" : role === "member" ? "Invited" : "You voted"}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CitiesStrip({
  cityRows,
}: {
  cityRows: { id: number; name: string; slug: string; state: string | null }[];
}) {
  return (
    <section className="mt-10">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Cities</h2>
        <Link href="/places" className="text-sm font-medium text-primary hover:underline">
          All places →
        </Link>
      </div>
      {cityRows.length === 0 ? (
        <EmptyState
          title="No cities yet"
          description="Add a city from the journal to get started."
          action={{ href: "/admin/cities/new", label: "Add a city" }}
        />
      ) : (
        <div className="relative -mx-4 sm:mx-0">
          <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {cityRows.map((city) => (
            <li key={city.id} className="min-w-[70%] shrink-0 snap-start sm:min-w-0 sm:shrink">
              <Link href={`/${city.slug}`} className="tile tile-lift block p-4 sm:p-5">
                <p className="font-heading text-xl font-semibold tracking-tight">{city.name}</p>
                {city.state && <p className="meta mt-1.5">{city.state}</p>}
              </Link>
            </li>
          ))}
          </ul>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent sm:hidden"
            aria-hidden
          />
        </div>
      )}
    </section>
  );
}

function SavedPlacesGrid({
  savedPlaces,
  username,
}: {
  savedPlaces: {
    saved: { visibility: string };
    place: { name: string; slug: string; image: string | null };
    city: { name: string; slug: string };
  }[];
  username: string;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Visit next</h2>
        <div className="flex flex-wrap items-center gap-3">
          {savedPlaces.length > 0 && (
            <>
              <Link
                href="/rooms/new"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                <Users className="size-3.5" />
                Start a room
              </Link>
              <Link
                href={profileHref(username)}
                className="text-sm font-medium text-primary hover:underline"
              >
                All on profile
              </Link>
            </>
          )}
        </div>
      </div>
      {savedPlaces.length === 0 ? (
        <EmptyState
          title="No places saved yet"
          description="Tap Visit next on a place page — pick Public or Close friends, and it saves instantly."
          action={{ href: "/places", label: "Browse places" }}
          secondaryAction={{ href: "/rooms/new", label: "Start a room" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {savedPlaces.map(({ place, city }, index) => (
            <li key={`${city.slug}-${place.slug}`} className="min-w-0">
              <SavedPlaceCard place={place} city={city} priority={index < 2} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SavedItemsGrid({
  savedItems,
  username,
}: {
  savedItems: {
    saved: { visibility: string };
    item: { id: number; name: string; image: string | null };
    visit: { id: number };
    place: { name: string; slug: string };
    city: { name: string; slug: string };
  }[];
  username: string;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Want to try</h2>
        {savedItems.length > 0 && (
          <Link
            href={profileHref(username)}
            className="text-sm font-medium text-primary hover:underline"
          >
            All on profile
          </Link>
        )}
      </div>
      {savedItems.length === 0 ? (
        <EmptyState
          title="No dishes saved yet"
          description="Tap Want to try on any dish page — pick who can see it and you're done."
          action={{ href: "/places", label: "Browse places" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {savedItems.map(({ item, place, city, visit }, index) => (
            <li key={item.id} className="min-w-0">
              <SavedItemCard
                item={item}
                place={place}
                city={city}
                visitId={visit.id}
                priority={index < 2}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function VisitGrid({
  title,
  visits,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  visits: {
    visit: { id: number; date: Date; rating: number; review: string | null };
    place: { name: string; slug: string; image: string | null };
    city: { name: string; slug: string };
  }[];
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <section className="mt-10 pb-2">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">{title}</h2>
      </div>
      {visits.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={{ href: "/admin/visit/new", label: "Log a visit" }}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {visits.map(({ visit, place, city }, index) => (
            <li key={visit.id} className="min-w-0">
              <Link
                href={`${placeHref(city.slug, place.slug)}/visits/${visit.id}`}
                className="tile tile-lift group flex h-full flex-col overflow-hidden"
              >
                {place.image ? (
                  <MediaImage
                    src={place.image}
                    alt={place.name}
                    variant="card"
                    priority={index < 2}
                    className="rounded-none rounded-t-2xl"
                  />
                ) : (
                  <MediaFallback label={place.name} className="rounded-none rounded-t-2xl" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-4">
                  <div className="flex min-w-0 items-start justify-between gap-1.5">
                    <p className="line-clamp-2 min-w-0 font-heading text-sm font-semibold leading-snug group-hover:text-primary sm:line-clamp-1 sm:text-lg sm:leading-normal">
                      {place.name}
                    </p>
                    {visit.rating > 0 && <Rating value={visit.rating} size="compact" />}
                  </div>
                  <p className="meta truncate">
                    {city.name}
                    {" · "}
                    {new Date(visit.date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                  {visit.review && (
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
                      {visit.review}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
