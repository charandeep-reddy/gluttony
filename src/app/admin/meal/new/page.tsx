import { requireProfile } from "@/lib/auth";
import { PathCrumbs } from "@/components/path-crumbs";
import { MealForm } from "../meal-form";

export const metadata = { title: "Log a meal — Journal" };

export default async function NewMealPage() {
  await requireProfile();

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "Log a meal" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Log a meal</h1>
        <p className="lede mt-3 max-w-md">
          Cooked it, ordered it, ate it — it’s still food memory. No calories, no guilt.
        </p>
      </header>

      <MealForm />
    </main>
  );
}
