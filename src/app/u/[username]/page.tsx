import Link from "next/link";
import { notFound } from "next/navigation";
import { loadProfilePage } from "@/db/profile-page";
import { getProfileByUsername } from "@/db/social";
import { profileHref, visitHref } from "@/lib/links";
import { visibilityLabel } from "@/lib/visibility";
import { savedVisibilityLabel } from "@/lib/saved-visibility";
import { VisitRowCard } from "@/components/visit-row-card";
import { EmptyState } from "@/components/empty-state";
import { PathCrumbs } from "@/components/path-crumbs";
import { SavedPlaceCard } from "@/components/saved-place-card";
import { SavedItemCard } from "@/components/saved-item-card";
import { ProfileHero } from "../profile-hero";
import { MealCard } from "@/components/meal-card";

type PageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Profile not found" };
  return {
    title: `${profile.displayName} (@${profile.username}) — Gluttony`,
    description: `Food journal for @${profile.username}`,
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  const data = await loadProfilePage(username);
  if (!data) notFound();

  const {
    profile,
    viewer,
    viewerProfile,
    isOwner,
    viewerFollows,
    viewerIsCloseFriend,
    visits,
    visibleCount,
    meals,
    mealsCount,
    savedList,
    savedCount,
    savedItemsList,
    savedItemsCount,
    followers,
    following,
    publicCount,
  } = data;

  const empty = emptyVisitsCopy({
    isOwner,
    viewerFollows,
    viewerIsCloseFriend,
    canFollow: !!viewerProfile && !isOwner,
    username: profile.username,
  });

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Home", href: "/" },
            { label: `@${profile.username}` },
          ]}
        />
        <ProfileHero
          username={profile.username}
          displayName={profile.displayName}
          publicCount={publicCount}
          initialFollowers={followers}
          followingCount={following}
          isOwner={isOwner}
          canFollow={!!viewerProfile && !isOwner}
          initiallyFollowing={viewerFollows}
          viewerNeedsUsername={!!viewer && !viewerProfile && !isOwner}
          signedOut={!viewer}
        />
        <p className="lede mt-4 max-w-md">
          {isOwner
            ? "Your journal and shortlist. Public saves and visits are for everyone; Close friends items stay private."
            : viewerIsCloseFriend
              ? "You’re on their Close friends list — public and private notes show below."
              : viewerFollows
                ? "You’re following this palate — public notes and saves show below."
                : "Short public notes from tables they trust. Follow for their public feed."}
        </p>
      </header>

      <section className="mb-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Visits</h2>
          <span className="chip" title="Visits you can see on this profile">
            {visibleCount} visible
          </span>
        </div>

        {visits.length === 0 ? (
          <EmptyState
            title={empty.title}
            description={empty.description}
            action={empty.action}
            secondaryAction={empty.secondaryAction}
          />
        ) : (
          <ul className="space-y-3">
            {visits.map(({ visit, place, city }) => {
              const dateLabel = visit.date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
              return (
                <li key={visit.id}>
                  <VisitRowCard
                    href={visitHref(city.slug, place.slug, visit.id)}
                    placeName={place.name}
                    placeImage={place.image}
                    rating={visit.rating}
                    review={visit.review}
                    meta={
                      <>
                        {city.name} · {dateLabel}
                        {visit.visibility !== "public"
                          ? ` · ${visibilityLabel(visit.visibility)}`
                          : ""}
                      </>
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(meals.length > 0 || isOwner) && (
        <section className="mb-10">
          <div className="section-head">
            <h2 className="text-2xl sm:text-3xl">Meals</h2>
            <span className="chip" title="Home-cooked and ordered-in meals you can see">
              {mealsCount} visible
            </span>
          </div>

          {meals.length === 0 ? (
            <EmptyState
              title={isOwner ? "No meals logged yet" : "Nothing shared yet"}
              description={
                isOwner
                  ? "Cooked something good? Log it — the journal doesn’t stop at restaurants."
                  : "They haven’t shared a home meal yet."
              }
              action={
                isOwner
                  ? { href: "/admin/meal/new", label: "Log a meal" }
                  : undefined
              }
            />
          ) : (
            <ul className="space-y-3">
              {meals.map((meal) => (
                <li key={meal.id}>
                  <MealCard
                    variant="row"
                    title={meal.title}
                    image={meal.image}
                    source={meal.source}
                    sourceNote={meal.sourceNote}
                    date={meal.date}
                    rating={meal.rating}
                    review={meal.review}
                    href={isOwner ? `/admin/meals/${meal.id}/edit` : undefined}
                    meta={
                      meal.visibility !== "public"
                        ? visibilityLabel(meal.visibility)
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(savedList.length > 0 || isOwner) && (
        <section className="mb-10">
          <div className="section-head">
            <h2 className="text-2xl sm:text-3xl">Visit next</h2>
            <span className="chip" title="Places saved for a future visit">
              {savedCount}
            </span>
          </div>
          {savedList.length === 0 ? (
            <EmptyState
              title="No saved places yet"
              description="Tap Visit next on any place page — pick Public or Close friends and it saves instantly."
              action={{ href: "/places", label: "Browse places" }}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:gap-4">
              {savedList.map(({ saved, place, city }, index) => (
                <li key={saved.id} className="min-w-0">
                  <SavedPlaceCard
                    place={place}
                    city={city}
                    priority={index < 2}
                    meta={
                      isOwner && saved.visibility !== "public"
                        ? savedVisibilityLabel(saved.visibility)
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(savedItemsList.length > 0 || isOwner) && (
        <section className="mb-10">
          <div className="section-head">
            <h2 className="text-2xl sm:text-3xl">Want to try</h2>
            <span className="chip" title="Dishes saved to order later">
              {savedItemsCount}
            </span>
          </div>
          {savedItemsList.length === 0 ? (
            <EmptyState
              title="No saved dishes yet"
              description="Tap Want to try on any dish page — pick who can see it and you're done."
              action={{ href: "/places", label: "Browse places" }}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:gap-4">
              {savedItemsList.map(({ saved, item, place, city, visit }, index) => (
                <li key={saved.id} className="min-w-0">
                  <SavedItemCard
                    item={item}
                    place={place}
                    city={city}
                    visitId={visit.id}
                    priority={index < 2}
                    meta={
                      isOwner && saved.visibility !== "public"
                        ? savedVisibilityLabel(saved.visibility)
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isOwner && (
        <p className="mt-8 text-sm text-muted-foreground">
          Places live in the shared catalog.{" "}
          <Link href="/places" className="text-primary hover:underline">
            Browse places
          </Link>{" "}
          ·{" "}
          <Link href="/admin/visit/new" className="text-primary hover:underline">
            log a visit
          </Link>{" "}
          ·{" "}
          <Link href="/admin/meal/new" className="text-primary hover:underline">
            log a meal
          </Link>
          .
        </p>
      )}
    </main>
  );
}

function emptyVisitsCopy(args: {
  isOwner: boolean;
  viewerFollows: boolean;
  viewerIsCloseFriend: boolean;
  canFollow: boolean;
  username: string;
}) {
  const { isOwner, viewerFollows, viewerIsCloseFriend, canFollow, username } = args;

  if (isOwner) {
    return {
      title: "No visits yet",
      description: "Log a meal after you leave the table — then share your profile link.",
      action: { href: "/admin/visit/new", label: "Log a visit" },
      secondaryAction: undefined as { href: string; label: string } | undefined,
    };
  }

  if (viewerIsCloseFriend) {
    return {
      title: "Nothing shared yet",
      description:
        "You’re on their Close friends list, but there’s no visit to show. Try another palate.",
      action: { href: "/search", label: "Search people" },
      secondaryAction: undefined as { href: string; label: string } | undefined,
    };
  }

  if (viewerFollows) {
    return {
      title: "No public visits yet",
      description:
        "You’re following them, but they haven’t posted a public visit. Close friends notes stay private.",
      action: { href: "/search", label: "Search people" },
      secondaryAction: undefined as { href: string; label: string } | undefined,
    };
  }

  if (canFollow) {
    return {
      title: "Nothing visible here",
      description:
        "No public visits yet — follow for their public feed, or find someone else.",
      action: { href: "/search", label: "Search people" },
      secondaryAction: undefined as { href: string; label: string } | undefined,
    };
  }

  return {
    title: "Nothing visible here",
    description:
      "This journal has no public visits. Sign in to follow, or search for another palate.",
    action: {
      href: `/login?next=${encodeURIComponent(profileHref(username))}`,
      label: "Sign in to follow",
    },
    secondaryAction: { href: "/search", label: "Search people" },
  };
}
