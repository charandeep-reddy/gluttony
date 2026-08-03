import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireAdminEmail } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, places } from "@/db/schema";
import { updatePlace } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import { Field, FieldInput, FieldSelect } from "@/components/admin/fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { SubmitForm } from "@/components/admin/submit-form";

type PageProps = { params: Promise<{ id: string }> };

export const metadata = { title: "Edit place — Desk" };

export default async function EditPlacePage({ params }: PageProps) {
  await requireAdminEmail();

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [[place], cityRows] = await Promise.all([
    db.select().from(places).where(eq(places.id, id)).limit(1),
    db.select().from(cities).orderBy(asc(cities.name)),
  ]);
  if (!place) notFound();

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "Edit place" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Edit place</h1>
        <p className="lede mt-3">{place.name}</p>
      </header>

      <SubmitForm action={updatePlace} submitLabel="Save place">
        <input type="hidden" name="id" value={place.id} />
        <Field label="City">
          <FieldSelect name="cityId" required defaultValue={place.cityId}>
            {cityRows.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FieldSelect>
        </Field>
        <Field label="Name">
          <FieldInput name="name" required defaultValue={place.name} placeholder="Restaurant name" />
        </Field>
        <Field label="Address">
          <FieldInput name="address" required defaultValue={place.address} placeholder="Street, area" />
        </Field>
        <Field label="Maps link">
          <FieldInput
            name="mapsUrl"
            type="url"
            required
            defaultValue={place.mapsUrl ?? ""}
            placeholder="https://maps.app.goo.gl/…"
          />
        </Field>
        <ImagePicker name="image" currentUrl={place.image} />
      </SubmitForm>
    </main>
  );
}
