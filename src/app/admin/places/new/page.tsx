import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db/client";
import { cities } from "@/db/schema";
import { createPlace } from "@/app/admin/actions";
import { PathCrumbs } from "@/components/path-crumbs";
import { ActionForm } from "@/components/form/action-form";
import { PlaceFields } from "@/components/form/place-fields";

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
        <ActionForm action={createPlace} submitLabel="Create place">
          <PlaceFields cities={cityRows} />
        </ActionForm>
      )}
    </main>
  );
}
