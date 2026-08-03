import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireAdminEmail } from "@/lib/auth";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { updateCity } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import { Field, FieldInput } from "@/components/admin/fields";
import { SubmitForm } from "@/components/admin/submit-form";

type PageProps = { params: Promise<{ id: string }> };

export const metadata = { title: "Edit city — Desk" };

export default async function EditCityPage({ params }: PageProps) {
  await requireAdminEmail();

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [city] = await db.select().from(cities).where(eq(cities.id, id)).limit(1);
  if (!city) notFound();

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "Edit city" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Edit city</h1>
        <p className="lede mt-3">{city.name}</p>
      </header>

      <SubmitForm action={updateCity} submitLabel="Save city">
        <input type="hidden" name="id" value={city.id} />
        <Field label="Name">
          <FieldInput name="name" required defaultValue={city.name} placeholder="Bengaluru" />
        </Field>
        <Field label="State (optional)">
          <FieldInput name="state" defaultValue={city.state ?? ""} placeholder="Karnataka" />
        </Field>
      </SubmitForm>
    </main>
  );
}
