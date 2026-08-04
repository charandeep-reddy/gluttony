import { notFound, redirect } from "next/navigation";
import { isAdminEmail, requireUser } from "@/lib/auth";
import { getMealById } from "@/db/meals";
import { parseMealSource } from "@/lib/meals";
import { parseVisibility } from "@/lib/visibility";
import { PathCrumbs } from "@/components/path-crumbs";
import { MealForm } from "../../../meal/meal-form";

type PageProps = { params: Promise<{ id: string }> };

export const metadata = { title: "Edit meal — Journal" };

export default async function EditMealPage({ params }: PageProps) {
  const user = await requireUser();
  const admin = isAdminEmail(user.email);

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const meal = await getMealById(id);
  if (!meal) notFound();
  if (!admin && meal.userId !== user.id) redirect("/admin/meals");

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "Meals", href: "/admin/meals" },
            { label: "Edit meal" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Edit meal</h1>
      </header>

      <MealForm
        submitLabel="Save meal"
        defaults={{
          id: meal.id,
          title: meal.title,
          date: meal.date,
          source: parseMealSource(meal.source),
          sourceNote: meal.sourceNote,
          visibility: parseVisibility(meal.visibility),
          review: meal.review,
          rating: meal.rating,
          image: meal.image,
        }}
      />
    </main>
  );
}
