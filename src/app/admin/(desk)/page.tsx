import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { profileHref } from "@/lib/links";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Journal — Gluttony" };

type PageProps = {
  searchParams: Promise<{ created?: string; deleted?: string }>;
};

export default async function AdminPage({ searchParams }: PageProps) {
  const [{ created, deleted }, { profile }] = await Promise.all([
    searchParams,
    requireProfile(),
  ]);

  return (
    <main className="shell">
      <header className="mb-8">
        <p className="meta mb-2">Your journal</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Log</h1>
        <p className="lede mt-3 max-w-md">
          Save visits to your food memory. Places stay shared — the notes are yours.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/admin/visit/new" className={cn(buttonVariants())}>
            Log a visit
          </Link>
          <Link href={profileHref(profile.username)} className={cn(buttonVariants({ variant: "outline" }))}>
            View profile
          </Link>
          <Link href="/admin/cities/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New city
          </Link>
          <Link href="/admin/places/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New place
          </Link>
        </div>
      </header>

      {(created || deleted) && (
        <p className="mb-6 rounded-xl border border-live/30 bg-live/10 px-4 py-3 text-sm text-live">
          {created ? `Logged: ${created}.` : `Deleted ${deleted}.`}
        </p>
      )}
    </main>
  );
}
