import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createCity } from "@/app/admin/actions";
import { Field, FieldInput } from "@/components/admin/fields";
import { SubmitForm } from "@/components/admin/submit-form";

export const metadata = { title: "New city — Admin" };

export default async function NewCityPage() {
  await requireUser();

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6">
        <nav className="crumb mb-3">
          <Link href="/admin">Desk</Link>
          <span className="mx-2 text-border">/</span>
          <span className="text-foreground">New city</span>
        </nav>
        <h1 className="text-4xl sm:text-5xl">New city</h1>
      </header>

      <div className="pt-8">
        <SubmitForm action={createCity} submitLabel="Create city">
          <Field label="Name">
            <FieldInput name="name" required placeholder="Bengaluru" />
          </Field>
          <Field label="State (optional)">
            <FieldInput name="state" placeholder="Karnataka" />
          </Field>
        </SubmitForm>
      </div>
    </main>
  );
}
