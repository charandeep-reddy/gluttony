"use client";

import Link from "next/link";
import { ExternalLink, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { VisitNextButton } from "@/components/visit-next-button";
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
      <Link
        href={logVisitHref}
        className={cn(buttonVariants({ size: "default" }), "md:h-9 md:px-3.5 md:text-sm")}
      >
        Mark a visit
      </Link>
      <Link href={`/rooms/new?placeId=${placeId}`} className={cn(buttonVariants({ variant: "outline" }))}>Ask friends</Link>
      {mapsUrl ? (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline", size: "default" }),
            "md:h-9 md:px-3.5 md:text-sm",
          )}
        >
          <ExternalLink className="size-3.5" />
          Maps
        </a>
      ) : null}
      <VisitNextButton
        placeId={placeId}
        initiallySaved={initiallySaved}
        initialVisibility={initialVisibility}
        loginNext={loginNext}
        signedOut={signedOut}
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
