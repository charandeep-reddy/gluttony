import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { ShareButton } from "@/components/share-button";
import { UserAvatar } from "@/components/user-avatar";
import { VisitNextButton } from "@/components/visit-next-button";
import { buttonVariants } from "@/components/ui/button";
import type { FeedPost } from "@/db/feed";
import { placeHref, profileHref, visitHref } from "@/lib/links";
import { cn } from "@/lib/utils";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/**
 * A public post: photo, caption, who posted it, and the real place it points to,
 * with View place, Directions (only when the place has a Maps link), Save and Share.
 */
export function PostCard({
  post,
  saved,
  signedOut,
  priority,
}: {
  post: FeedPost;
  saved: boolean;
  signedOut: boolean;
  priority?: boolean;
}) {
  const { visit, place, city, author } = post;
  const placePath = placeHref(city.slug, place.slug);
  const postPath = visitHref(city.slug, place.slug, visit.id);

  return (
    <article className="tile overflow-hidden">
      <MediaImage
        src={visit.image}
        alt={visit.review ? `Photo at ${place.name}: ${visit.review.slice(0, 80)}` : `Photo at ${place.name}`}
        variant="hero"
        priority={priority}
        className="rounded-none"
      />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          {author ? (
            <>
              <UserAvatar name={author.displayName || author.username} size="sm" />
              <Link href={profileHref(author.username)} className="min-w-0 truncate text-sm font-medium hover:text-primary">
                @{author.username}
              </Link>
            </>
          ) : null}
          <Link href={postPath} className="meta ml-auto shrink-0 hover:text-foreground">
            {dateFmt.format(visit.date)}
          </Link>
        </div>

        {visit.review ? <p className="line-clamp-4 text-[15px] leading-6">{visit.review}</p> : null}

        <Link href={placePath} className="group flex items-start gap-2 rounded-xl bg-secondary/60 p-3">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0">
            <span className="block font-heading font-semibold group-hover:text-primary">{place.name}</span>
            <span className="meta line-clamp-1">{place.address}</span>
          </span>
        </Link>

        <div className="flex flex-wrap gap-2">
          <Link href={placePath} className={cn(buttonVariants(), "min-h-11")}>
            View place
          </Link>
          {place.mapsUrl ? (
            <a
              href={place.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <Navigation className="size-3.5" aria-hidden /> Directions
            </a>
          ) : null}
          <VisitNextButton placeId={place.id} initiallySaved={saved} loginNext={placePath} signedOut={signedOut} />
          <ShareButton path={postPath} title={`${place.name} on Gluttony`} className="min-h-11" />
        </div>
      </div>
    </article>
  );
}
