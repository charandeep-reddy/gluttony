import { notFound, redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getProfile, isAdminEmail, requireUser } from "@/lib/auth";
import { db } from "@/db/client";
import { cities, places, visits } from "@/db/schema";
import { updateVisit } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import {
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  RatingSelect,
} from "@/components/admin/fields";
import { SubmitForm } from "@/components/admin/submit-form";

type PageProps = { params: Promise<{ id: string }> };

export const metadata = { title: "Edit visit — Journal" };

function dateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function EditVisitPage({ params }: PageProps) {
  const user = await requireUser();
  const admin = isAdminEmail(user.email);
  const profile = await getProfile(user.id);

  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [[visit], placeRows] = await Promise.all([
    db.select().from(visits).where(eq(visits.id, id)).limit(1),
    db
      .select({ place: places, city: cities })
      .from(places)
      .innerJoin(cities, eq(places.cityId, cities.id))
      .orderBy(asc(places.name)),
  ]);
  if (!visit) notFound();
  if (!admin && visit.userId !== user.id) redirect("/admin");

  return (
    <main className="shell max-w-xl">
      <header className="mb-8">
        <PathCrumbs
          items={[
            { label: "Journal", href: "/admin" },
            { label: "Edit visit" },
          ]}
        />
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Edit visit</h1>
      </header>

      <SubmitForm action={updateVisit} submitLabel="Save visit">
        <input type="hidden" name="id" value={visit.id} />
        <Field label="Place">
          <FieldSelect name="placeId" required defaultValue={visit.placeId}>
            {placeRows.map(({ place, city }) => (
              <option key={place.id} value={place.id}>
                {place.name} — {city.name}
              </option>
            ))}
          </FieldSelect>
        </Field>
        <Field label="Date">
          <FieldInput name="date" type="date" required defaultValue={dateInputValue(visit.date)} />
        </Field>
        <Field label="Rating">
          <RatingSelect name="rating" defaultValue={visit.rating} />
        </Field>
        <Field label="Note">
          <FieldTextarea name="review" rows={4} defaultValue={visit.review ?? ""} />
        </Field>
        <Field label="Who can see this">
          <FieldSelect name="visibility" defaultValue={visit.visibility || "public"}>
            <option value="public">Public — on your profile</option>
            <option value="circle">Circle — people who follow you</option>
            <option value="private" disabled={!profile?.isPro}>
              Private{profile?.isPro ? "" : " (Pro)"}
            </option>
          </FieldSelect>
        </Field>
      </SubmitForm>
    </main>
  );
}
