import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { createPlace } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import { Field, FieldInput, FieldSelect } from "@/components/admin/fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { SubmitForm } from "@/components/admin/submit-form";

export const metadata = { title: "New place — Desk" };

export default async function NewPlacePage() {
  const cityRows = await db.select().from(cities).orderBy(asc(cities.name));

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "New place" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">New place</h1>
        <p className="lede mt-3">Add a restaurant or spot. Image uploads to storage.</p>
      </header>

      {cityRows.length === 0 ? (
        <p className="lede">
          No cities yet.{" "}
          <Link href="/admin/cities/new" className="font-medium text-primary hover:underline">
            Create a city
          </Link>{" "}
          first.
        </p>
      ) : (
        <SubmitForm action={createPlace} submitLabel="Create place">
          <Field label="City">
            <FieldSelect name="cityId" required defaultValue="">
              <option value="" disabled>
                Select a city…
              </option>
              {cityRows.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FieldSelect>
          </Field>
          <Field label="Name">
            <FieldInput name="name" required placeholder="Restaurant name" />
          </Field>
          <Field label="Address">
            <FieldInput name="address" required placeholder="Street, area" />
          </Field>
          <Field label="Maps link">
            <FieldInput
              name="mapsUrl"
              type="url"
              required
              placeholder="https://maps.app.goo.gl/…"
            />
          </Field>
          <ImagePicker name="image" />
        </SubmitForm>
      )}
    </main>
  );
}
