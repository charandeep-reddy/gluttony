import type { ReactNode } from "react";
import Link from "next/link";
import { Rating } from "@/components/rating";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { cn } from "@/lib/utils";

type VisitRowCardProps = {
  href: string;
  placeName: string;
  placeImage?: string | null;
  meta: ReactNode;
  review?: string | null;
  rating?: number;
  className?: string;
};

/** Single primary link — keep meta as plain text/spans, not nested anchors. */
export function VisitRowCard({
  href,
  placeName,
  placeImage,
  meta,
  review,
  rating = 0,
  className,
}: VisitRowCardProps) {
  return (
    <article
      className={cn(
        "tile tile-lift relative flex items-center gap-3 p-4",
        className,
      )}
    >
      {placeImage ? (
        <MediaImage
          src={placeImage}
          alt=""
          variant="thumb"
          className="size-12 shrink-0 rounded-xl"
        />
      ) : (
        <MediaFallback
          label={placeName}
          variant="thumb"
          className="size-12 shrink-0 rounded-xl"
        />
      )}
      <div className="min-w-0 flex-1">
        <Link
          href={href}
          className="font-heading text-lg font-semibold after:absolute after:inset-0 hover:text-primary"
        >
          <span className="line-clamp-2 sm:truncate">{placeName}</span>
        </Link>
        <p className="meta relative z-10 mt-1 truncate">{meta}</p>
        {review ? (
          <p className="relative z-10 mt-2 line-clamp-2 text-sm text-foreground/80">{review}</p>
        ) : null}
      </div>
      {rating > 0 ? (
        <Rating value={rating} size="compact" className="relative z-10 shrink-0" />
      ) : null}
    </article>
  );
}
