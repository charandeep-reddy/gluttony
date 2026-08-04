import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { listMyMeals } from "@/db/meals";
import { PathCrumbs } from "@/components/path-crumbs";
import { EmptyState } from "@/components/empty-state";
import { MealCard } from "@/components/meal-card";
import { DeleteMealButton } from "@/components/delete-meal-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Meals — Journal" };

export default async function MealsPage() {
  const { user } = await requireProfile();
  const meals = await listMyMeals(user.id);

  return (
    <main className="shell max-w-3xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "Meals" },
          ]}
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Your meals</h1>
            <p className="lede mt-3 max-w-md">
              Everything you cooked or ordered in — the journal doesn’t stop at
              restaurants.
            </p>
          </div>
          <Link
            href="/admin/meal/new"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Log a meal
          </Link>
        </div>
      </header>

      {meals.length === 0 ? (
        <EmptyState
          title="No meals logged yet"
          description="Cooked something good? Log it — your taste profile is watching."
          action={{ href: "/admin/meal/new", label: "Log a meal" }}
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
                href={`/admin/meals/${meal.id}/edit`}
                meta={meal.visibility !== "public" ? "Close friends" : undefined}
                actions={
                  <>
                    <Link
                      href={`/admin/meals/${meal.id}/edit`}
                      className={cn(
                        buttonVariants({ variant: "ghost" }),
                        "min-h-11 px-3 md:h-9 md:min-h-0",
                      )}
                    >
                      Edit
                    </Link>
                    <DeleteMealButton id={meal.id} title={meal.title} />
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
