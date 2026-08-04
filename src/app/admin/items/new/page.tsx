import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cities, places, visits } from "@/db/schema";
import { createItem } from "@/app/admin/actions";
import { isAdminEmail, requireUser } from "@/lib/auth";
import { PathCrumbs } from "@/components/path-crumbs";
import {
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  RatingSelect,
} from "@/components/admin/fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { SubmitForm } from "@/components/admin/submit-form";

export const metadata = { title: "New dish — Journal" };

export default async function NewItemPage() {
  const user = await requireUser();
  const admin = isAdminEmail(user.email);

  const visitRows = await db
    .select({ visit: visits, place: places, city: cities })
    .from(visits)
    .innerJoin(places, eq(visits.placeId, places.id))
    .innerJoin(cities, eq(places.cityId, cities.id))
    .where(admin ? undefined : eq(visits.userId, user.id))
    .orderBy(desc(visits.date))
    .limit(100);

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "New dish" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">New dish</h1>
        <p className="lede mt-3">
          {admin
            ? "Attach a dish to any visit."
            : "Attach a dish to one of your visits."}
        </p>
      </header>

      {visitRows.length === 0 ? (
        <p className="lede">
          No visits yet.{" "}
          <Link href="/admin/visit/new" className="font-medium text-primary hover:underline">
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
    </main>
  );
}
