import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { createPlace } from "@/app/admin/actions";
import { Field, FieldInput, FieldSelect } from "@/components/admin/fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { SubmitForm } from "@/components/admin/submit-form";

export const metadata = { title: "New place — Admin" };

export default async function NewPlacePage() {
  await requireUser();
  const cityRows = await db.select().from(cities).orderBy(asc(cities.name));

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/admin">Desk</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">New place</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">New place</h1>
        <p className="lede mt-4 max-w-md">
          Add a restaurant or spot. Image uploads to Supabase Storage.
        </p>
      </header>

      <div className="pt-8">
        {cityRows.length === 0 ? (
          <p className="lede">
            No cities yet.{" "}
            <Link href="/admin/cities/new" className="text-primary underline-offset-2 hover:underline">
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
      </div>
    </main>
  );
}
