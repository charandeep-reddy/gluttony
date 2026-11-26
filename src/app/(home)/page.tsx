import Link from "next/link";
import { redirect } from "next/navigation";
import { Compass, Dices, MapPin, Users } from "lucide-react";
import { getHomeData, getPersonalizedHome, getPlacesDirectory } from "@/db/queries";
import { getUser, getProfile } from "@/lib/auth";
import { placeHref, profileHref } from "@/lib/links";
import { Rating } from "@/components/rating";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { EmptyState } from "@/components/empty-state";
import { SavedPlaceCard } from "@/components/saved-place-card";
import { PlaceCard } from "@/components/place-card";
import { PostCard } from "@/components/post-card";
import { getPublicFeed, getSavedPlaceIds } from "@/db/feed";
import { PrefetchLikelyRoutes } from "@/components/prefetch-likely-routes";
import { listMyRooms } from "@/app/rooms/actions";
import { buttonVariants } from "@/components/ui/button";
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

// Anantapur is where Gluttony starts. Other cities appear through Explore once
// they have places; this constant is the only thing the home page hardcodes.
const HOME_CITY_SLUG = "anantapur";

async function DiscoveryIntro() {
  return (
    <section className="rounded-3xl bg-primary px-6 pb-7 pt-8 text-primary-foreground sm:px-10 sm:pb-10 sm:pt-12">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-sm font-medium">
        <MapPin className="size-4" aria-hidden /> Anantapur
      </p>
      <h1 className="mt-4 max-w-[13ch] font-heading text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-6xl">
        Where to next?
      </h1>
      <p className="mt-4 max-w-md text-base leading-7 text-primary-foreground/85">
        Find places to go in your city, save the ones you like, and let friends vote when nobody can decide.
      </p>
      <div className="mt-7 flex flex-wrap gap-2.5">
        <Link
          href="/places"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary-foreground px-6 text-base font-semibold text-primary transition-transform active:scale-[0.98]"
        >
          <Compass className="size-5" aria-hidden /> Explore places
        </Link>
        <Link
          href="/pick"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-primary-foreground/40 px-5 text-base font-semibold transition-colors hover:bg-primary-foreground/10"
        >
          <Dices className="size-5" aria-hidden /> Surprise me
        </Link>
      </div>
    </section>
  );
}

/** Latest posts from invited creators. Renders nothing until there is at least one. */
async function LatestPosts() {
  const [posts, user] = await Promise.all([getPublicFeed(3), getUser()]);
  if (posts.length === 0) return null;
  const saved = user ? await getSavedPlaceIds(user.id, posts.map((p) => p.place.id)) : new Set<number>();
  return (
    <section className="mt-10">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Latest</h2>
        <Link href="/feed" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          See all
        </Link>
      </div>
      <ul className="space-y-5">
        {posts.map((post) => (
          <li key={post.visit.id}>
            <PostCard post={post} saved={saved.has(post.place.id)} signedOut={!user} />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function DiscoveryPlaces() {
  const rows = (await getPlacesDirectory()).filter((row) => row.citySlug === HOME_CITY_SLUG).slice(0, 8);
  return (
    <>
      <section className="mt-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Places in Anantapur</h2>
          {rows.length > 0 && (
            <Link href={`/${HOME_CITY_SLUG}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
              See all
            </Link>
          )}
        </div>
        {rows.length ? (
          <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
            {rows.map(({ place, citySlug, cityName, visitCount, rating }, index) => (
              <li key={place.id} className="w-[58vw] max-w-60 shrink-0 snap-start sm:w-auto sm:max-w-none">
                <PlaceCard
                  place={place}
                  city={{ slug: citySlug, name: cityName }}
                  visitCount={Number(visitCount)}
                  rating={rating.overall}
                  priority={index < 2}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Anantapur places are on their way"
            description="The Anantapur collection is still being built. You can still start a plan with your own choices."
            action={{ href: "/rooms/new", label: "Start a plan" }}
            secondaryAction={{ href: "/places", label: "Browse all places" }}
          />
        )}
      </section>
      <section className="tile mt-8 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl">Can&apos;t decide?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add a few choices, share the link, and friends vote. No account needed.</p>
        </div>
        <Link href="/rooms/new" className={cn(buttonVariants(), "h-11 w-full justify-center sm:w-auto")}>
          <Users className="size-4" aria-hidden /> Start a plan
        </Link>
      </section>
    </>
  );
}

async function GuestHome() {
  const { cities: cityRows, recentVisits } = await getHomeData();

  return (
    <main className="shell">
      <PrefetchLikelyRoutes />
      <DiscoveryIntro />


      <LatestPosts />
      <DiscoveryPlaces />
      <RoomsStrip />

      <CitiesStrip cityRows={cityRows} />
      {recentVisits.length > 0 && (
        <VisitGrid
          title="Recent visits"
          visits={recentVisits}
          emptyTitle="Nothing logged yet"
          emptyDescription="Your next meal note starts in the journal."
        />
      )}
    </main>
  );
}

async function SignedInHome({ userId, username }: { userId: string; username: string }) {
  // Feed and saved dishes live under You (/me); home leads with places, plans and saved places.
  const { cities: cityRows, savedPlaces } = await getPersonalizedHome(userId);

  return (
    <main className="shell">
      <PrefetchLikelyRoutes />
      <DiscoveryIntro />

      <LatestPosts />
      <DiscoveryPlaces />
      <RoomsStrip />

      <SavedPlacesGrid savedPlaces={savedPlaces} username={username} />

      <CitiesStrip cityRows={cityRows} />
    </main>
  );
}

async function RoomsStrip() {
  const rooms = (await listMyRooms()).slice(0, 4);
  if (rooms.length === 0) return null;

  return (
    <section className="mt-6">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl">Your plans</h2>
        <Link href="/rooms" className="text-sm font-medium text-primary hover:underline">
          All plans →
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
  // One city is already covered by the Anantapur section above; show this once there are more.
  if (cityRows.length < 2) return null;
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
          description="Tap Save for later on a place page. Pick Public or Close friends and it saves instantly."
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
