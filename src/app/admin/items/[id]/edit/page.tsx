import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { requireAdminEmail } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, items, places, visits } from "@/db/schema";
import { updateItem } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import { Field, FieldSelect } from "@/components/form/fields";
import { ActionForm } from "@/components/form/action-form";
import { DishFields } from "@/components/form/dish-fields";

type PageProps = { params: Promise<{ id: string }> };

export const metadata = { title: "Edit dish — Desk" };

export default async function EditItemPage({ params }: PageProps) {
  await requireAdminEmail();

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [[item], visitRows] = await Promise.all([
    db.select().from(items).where(eq(items.id, id)).limit(1),
    db
      .select({ visit: visits, place: places, city: cities })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(desc(visits.date))
      .limit(100),
  ]);
  if (!item) notFound();

  const hasCurrent = visitRows.some((r) => r.visit.id === item.visitId);
  if (!hasCurrent) {
    const [current] = await db
      .select({ visit: visits, place: places, city: cities })
      .from(visits)
      .innerJoin(places, eq(visits.placeId, places.id))
      .innerJoin(cities, eq(places.cityId, cities.id))
      .where(eq(visits.id, item.visitId))
      .limit(1);
    if (current) visitRows.unshift(current);
  }
  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "Edit dish" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Edit dish</h1>
        <p className="lede mt-3">{item.name}</p>
      </header>

      <ActionForm action={updateItem} submitLabel="Save dish">
        <input type="hidden" name="id" value={item.id} />
        <Field label="Visit">
          <FieldSelect name="visitId" required defaultValue={item.visitId}>
            {visitRows.map(({ visit, place, city }) => (
              <option key={visit.id} value={visit.id}>
                {place.name} — {city.name} —{" "}
                {visit.date.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </option>
            ))}
          </FieldSelect>
        </Field>
        <DishFields
          defaults={{
            name: item.name,
            price: item.price,
            rating: item.rating,
            review: item.review,
          }}
          imageCurrentUrl={item.image}
        />
      </ActionForm>
    </main>
  );
}
