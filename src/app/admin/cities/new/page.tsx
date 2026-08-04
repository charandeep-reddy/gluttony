import { PathCrumbs } from "@/components/path-crumbs";
import { createCity } from "@/app/admin/actions";
import { Field, FieldInput } from "@/components/form/fields";
import { ActionForm } from "@/components/form/action-form";

export const metadata = { title: "New city — Desk" };

export default async function NewCityPage() {
  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Desk", href: "/admin" },
            { label: "New city" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">New city</h1>
      </header>

      <ActionForm action={createCity} submitLabel="Create city">
        <Field label="Name">
          <FieldInput name="name" required placeholder="Bengaluru" />
        </Field>
        <Field label="State (optional)">
          <FieldInput name="state" placeholder="Karnataka" />
        </Field>
      </ActionForm>
    </main>
  );
}
