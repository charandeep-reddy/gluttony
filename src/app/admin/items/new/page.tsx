import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, places, visits } from "@/db/schema";
import { createItem } from "@/app/admin/actions";
import {
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  RatingSelect,
} from "@/components/admin/fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { SubmitForm } from "@/components/admin/submit-form";

export const metadata = { title: "New dish — Admin" };

export default async function NewItemPage() {
  await requireUser();

  const visitRows = await db
    .select({ visit: visits, place: places, city: cities })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .orderBy(desc(visits.date))
    .limit(100);

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/admin">Desk</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">New dish</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">New dish</h1>
        <p className="lede mt-4 max-w-md">Attach a dish to an existing visit.</p>
      </header>

      <div className="pt-8">
        {visitRows.length === 0 ? (
          <p className="lede">
            No visits yet.{" "}
            <Link href="/admin/visit/new" className="text-primary underline-offset-2 hover:underline">
              Log a visit
            </Link>{" "}
            first.
          </p>
        ) : (
          <SubmitForm action={createItem} submitLabel="Create dish">
            <Field label="Visit">
              <FieldSelect name="visitId" required defaultValue="">
                <option value="" disabled>
                  Select a visit…
                </option>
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
            <Field label="Name">
              <FieldInput name="name" required placeholder="Dish name" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Price (₹)">
                <FieldInput name="price" type="number" min={0} step={1} />
              </Field>
              <Field label="Rating">
                <RatingSelect name="rating" />
              </Field>
            </div>
            <Field label="Note">
              <FieldTextarea name="review" rows={3} />
            </Field>
            <ImagePicker name="image" />
          </SubmitForm>
        )}
      </div>
    </main>
  );
}
