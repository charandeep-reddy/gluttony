"use client";

import Link from "next/link";
import { MoreHorizontal, Navigation, Users } from "lucide-react";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { VisitNextButton } from "@/components/visit-next-button";
import { QuickVisitButton } from "@/components/quick-visit-button";
import { cn } from "@/lib/utils";
import type { VisitVisibility } from "@/lib/visibility";

export function PlaceActions({
  citySlug,
  placeSlug,
  placeId,
  mapsUrl,
  itemsHref,
  logVisitHref,
  editHref,
  showEdit,
  initiallySaved,
  initialVisibility,
  signedOut,
}: {
  citySlug: string;
  placeSlug: string;
  placeId: number;
  mapsUrl: string | null;
  itemsHref: string;
  logVisitHref: string;
  editHref: string;
  showEdit: boolean;
  initiallySaved: boolean;
  initialVisibility: VisitVisibility;
  signedOut: boolean;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const loginNext = `/${citySlug}/${placeSlug}`;

  return (
    <div className="flex flex-wrap gap-2.5">
      {mapsUrl ? (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ size: "default" }), "md:h-9 md:px-3.5 md:text-sm")}
        >
          <Navigation className="size-3.5" aria-hidden />
          Directions
        </a>
      ) : null}
      <VisitNextButton
        placeId={placeId}
        initiallySaved={initiallySaved}
        initialVisibility={initialVisibility}
        loginNext={loginNext}
        signedOut={signedOut}
      />
      <Link
        href={`/rooms/new?placeId=${placeId}`}
        className={cn(
          buttonVariants({ variant: mapsUrl ? "outline" : "default", size: "default" }),
          "md:h-9 md:px-3.5 md:text-sm",
        )}
      >
        <Users className="size-3.5" aria-hidden />
        Plan with friends
      </Link>
      <QuickVisitButton
        placeId={placeId}
        loginNext={loginNext}
        signedOut={signedOut}
        className="md:h-9 md:px-3.5 md:text-sm"
      />
      <button
        type="button"
        className={cn(
          buttonVariants({ variant: "outline", size: "default" }),
          "md:hidden",
        )}
        aria-expanded={moreOpen}
        aria-label="More actions"
        onClick={() => setMoreOpen((v) => !v)}
      >
        <MoreHorizontal className="size-3.5" />
        More
      </button>
      <div
        className={cn(
          "hidden flex-wrap gap-2.5 md:flex",
          moreOpen && "flex w-full basis-full md:hidden",
        )}
      >
        <Link
          href={logVisitHref}
          className={cn(buttonVariants({ variant: "outline", size: "default" }), "md:h-9 md:px-3.5 md:text-sm")}
        >
          Log a visit with notes
        </Link>
        <Link
          href={itemsHref}
          className={cn(buttonVariants({ variant: "outline", size: "default" }), "md:h-9 md:px-3.5 md:text-sm")}
        >
          All dishes
        </Link>
        {showEdit ? (
          <Link
            href={editHref}
            className={cn(buttonVariants({ variant: "outline", size: "default" }), "md:h-9 md:px-3.5 md:text-sm")}
          >
            Edit
          </Link>
        ) : null}
      </div>
    </div>
  );
}
