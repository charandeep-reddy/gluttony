import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { profileHref, visitHref } from "@/lib/links";
import { getRecentVisitsForUser } from "@/db/queries";
import { getRecentMealsForUser } from "@/db/meals";
import { Rating } from "@/components/rating";
import { MealCard } from "@/components/meal-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Journal — Gluttony" };

type PageProps = {
  searchParams: Promise<{ created?: string; deleted?: string }>;
};

export default async function AdminPage({ searchParams }: PageProps) {
  const [{ created, deleted }, { user, profile }] = await Promise.all([
    searchParams,
    requireProfile(),
  ]);
  const [recentVisits, recentMeals] = await Promise.all([
    getRecentVisitsForUser(user.id, 5),
    getRecentMealsForUser(user.id, 4),
  ]);

  return (
    <main className="shell">
      <header className="mb-8">
        <p className="meta mb-2">Your journal</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Journal</h1>
        <p className="lede mt-3 max-w-md">
          Save visits to your food memory. Places stay shared — the notes are yours.
        </p>
        <div className="mt-6 space-y-3 sm:max-w-lg">
          <div className="grid grid-cols-2 gap-2">
            <Link href="/admin/visit/new" className={cn(buttonVariants(), "justify-center")}>
              Log a visit
            </Link>
            <Link
              href="/admin/meal/new"
              className={cn(buttonVariants({ variant: "secondary" }), "justify-center")}
            >
              Log a meal
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Link
              href={profileHref(profile.username)}
              className={cn(buttonVariants({ variant: "outline" }), "justify-center px-2 text-center text-xs sm:text-sm")}
            >
              Profile
            </Link>
            <Link
              href="/admin/places/new"
              className={cn(buttonVariants({ variant: "outline" }), "justify-center px-2 text-center text-xs sm:text-sm")}
            >
              Place
            </Link>
            <Link
              href="/admin/cities/new"
              className={cn(buttonVariants({ variant: "outline" }), "justify-center px-2 text-center text-xs sm:text-sm")}
            >
              City
            </Link>
          </div>
        </div>
      </header>

      {(created || deleted) && (
        <p className="mb-6 rounded-xl border border-live/30 bg-live/10 px-4 py-3 text-sm text-live">
          {created ? `Logged: ${created}.` : `Deleted ${deleted}.`}
        </p>
      )}

      <section>
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Recent visits</h2>
          <Link
            href={profileHref(profile.username)}
            className="text-sm font-medium text-primary hover:underline"
          >
            All on profile
          </Link>
        </div>
        {recentVisits.length === 0 ? (
          <p className="lede rounded-2xl border border-dashed border-border/80 bg-card/40 px-6 py-10 text-center">
            No visits logged yet.{" "}
            <Link href="/admin/visit/new" className="font-medium text-primary hover:underline">
              Log your first meal
            </Link>
            .
          </p>
        ) : (
          <ul className="space-y-3">
            {recentVisits.map(({ visit, place, city }) => {
              const dateLabel = visit.date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
              return (
                <li key={visit.id}>
                  <article className="tile relative flex items-center gap-3 p-4">
                    <Link
                      href={visitHref(city.slug, place.slug, visit.id)}
                      className="min-w-0 flex-1 after:absolute after:inset-0"
                    >
                      <p className="truncate font-heading text-lg font-semibold hover:text-primary">
                        {place.name}
                      </p>
                      <p className="meta mt-1 truncate">
                        {city.name} · {dateLabel}
                      </p>
                    </Link>
                    <div className="relative z-10 flex shrink-0 items-center gap-2">
                      {visit.rating > 0 && <Rating value={visit.rating} size="compact" />}
                      <Link
                        href={`/admin/visits/${visit.id}/edit`}
                        className={cn(
                          buttonVariants({ variant: "ghost" }),
                          "min-h-11 px-3 md:h-9 md:min-h-0",
                        )}
                      >
                        Edit
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <div className="section-head">
          <h2 className="text-2xl sm:text-3xl">Recent meals</h2>
          <Link
            href="/admin/meals"
            className="text-sm font-medium text-primary hover:underline"
          >
            All meals
          </Link>
        </div>
        {recentMeals.length === 0 ? (
          <p className="lede rounded-2xl border border-dashed border-border/80 bg-card/40 px-6 py-10 text-center">
            Nothing at home yet.{" "}
            <Link href="/admin/meal/new" className="font-medium text-primary hover:underline">
              Log something you cooked
            </Link>
            .
          </p>
        ) : (
          <ul className="space-y-3">
            {recentMeals.map((meal) => (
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
                  href={`/admin/meals/${meal.id}/edit`}
                  meta={meal.visibility !== "public" ? "Close friends" : undefined}
                  actions={
                    <Link
                      href={`/admin/meals/${meal.id}/edit`}
                      className={cn(
                        buttonVariants({ variant: "ghost" }),
                        "min-h-11 px-3 md:h-9 md:min-h-0",
                      )}
                    >
                      Edit
                    </Link>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
