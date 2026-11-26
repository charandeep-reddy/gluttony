"use client";

import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { buttonVariants } from "@/components/ui/button";
import { placeHref } from "@/lib/links";
import { QuickVisitButton } from "@/components/quick-visit-button";
import { mapsDirectionsHref } from "@/lib/maps";
import { cn } from "@/lib/utils";

type ResultOption = {
  optionId: number;
  label: string;
  votes: number;
  place: {
    id: number;
    image: string | null;
    cityName: string;
    citySlug: string;
    slug: string;
    address: string;
    mapsUrl: string | null;
  } | null;
};

const full = "w-full justify-center sm:w-auto";

/** "Anantapur, Andhra Pradesh" already names the city, so don't print it twice. */
function placeLine(place: { cityName: string; address: string }) {
  return place.address.toLowerCase().includes(place.cityName.toLowerCase())
    ? place.address
    : `${place.cityName} · ${place.address}`;
}

/** Directions only when the place has a saved Maps link; otherwise a clearly labelled address search. */
function MapsButton({ option, onOpen, primary }: { option: ResultOption; onOpen: (placeId: number | null) => void; primary: boolean }) {
  const place = option.place;
  if (!place) return null;
  const hasLink = !!place.mapsUrl;
  return (
    <a
      href={mapsDirectionsHref({ mapsUrl: place.mapsUrl, name: option.label, address: place.address })}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => onOpen(place.id)}
      className={cn(buttonVariants({ variant: primary && hasLink ? "default" : "outline", size: primary ? "lg" : "default" }), full)}
    >
      {hasLink ? <Navigation className="size-4" aria-hidden /> : <MapPin className="size-4" aria-hidden />}
      {hasLink ? "Directions" : "Search address in Maps"}
    </a>
  );
}

function PlaceLinks({ option, isSignedIn }: { option: ResultOption; isSignedIn: boolean }) {
  const place = option.place;
  if (!place) return null;
  return (
    <>
      <QuickVisitButton
        placeId={place.id}
        loginNext={placeHref(place.citySlug, place.slug)}
        signedOut={!isSignedIn}
        className={full}
      />
      <Link
        href={placeHref(place.citySlug, place.slug)}
        className={cn(buttonVariants({ variant: "ghost" }), full, "text-muted-foreground")}
      >
        Place page
      </Link>
    </>
  );
}

function StartAnother() {
  return (
    <Link href="/rooms/new" className={cn(buttonVariants(), full)}>
      Start another plan
    </Link>
  );
}

/**
 * What a closed plan shows. Exactly one leader is the winner; equal top scores
 * are a tie and nobody is picked; zero votes means no result. A text-only
 * choice never gets a map or place link because it has no place behind it.
 */
export function PlanResult({
  winner,
  tiedOptions,
  noVotes,
  isSignedIn,
  onOpenMaps,
}: {
  winner: ResultOption | null;
  tiedOptions: ResultOption[];
  noVotes: boolean;
  isSignedIn: boolean;
  onOpenMaps: (placeId: number | null) => void;
}) {
  if (winner) {
    return (
      <section aria-label="Result" className="tile overflow-hidden border-live/25">
        {winner.place?.image ? (
          <MediaImage src={winner.place.image} alt={winner.label} variant="card" className="rounded-none" />
        ) : null}
        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="meta mb-1">The group picked</p>
              <h2 className="break-words font-heading text-2xl font-bold tracking-tight sm:text-3xl">{winner.label}</h2>
              {winner.place ? (
                <p className="meta mt-1 line-clamp-2">{placeLine(winner.place)}</p>
              ) : null}
              <p className="meta mt-1">
                {winner.votes} {winner.votes === 1 ? "vote" : "votes"}
              </p>
            </div>
            <span className="chip-live shrink-0">Winner</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {winner.place ? (
              <>
                <MapsButton option={winner} onOpen={onOpenMaps} primary />
                <PlaceLinks option={winner} isSignedIn={isSignedIn} />
              </>
            ) : (
              <StartAnother />
            )}
          </div>
        </div>
      </section>
    );
  }

  if (tiedOptions.length > 1) {
    return (
      <section aria-label="Result" className="tile space-y-4 border-live/25 p-4 sm:p-5">
        <div>
          <p className="meta mb-1">No single winner</p>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">It&apos;s a tie</h2>
          <p className="lede mt-2">
            {tiedOptions.length} choices ended with {tiedOptions[0]!.votes} {tiedOptions[0]!.votes === 1 ? "vote" : "votes"} each. Pick one together, or run another round.
          </p>
        </div>
        <ul className="space-y-3">
          {tiedOptions.map((o) => (
            <li key={o.optionId} className="rounded-2xl bg-secondary/60 p-3.5">
              <p className="font-heading text-lg font-semibold">{o.label}</p>
              {o.place ? <p className="meta mt-0.5 line-clamp-1">{o.place.address}</p> : null}
              {o.place ? (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <MapsButton option={o} onOpen={onOpenMaps} primary={false} />
                  <Link href={placeHref(o.place.citySlug, o.place.slug)} className={cn(buttonVariants({ variant: "ghost" }), full, "text-muted-foreground")}>
                    Place page
                  </Link>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        <StartAnother />
      </section>
    );
  }

  if (noVotes) {
    return (
      <section aria-label="Result" className="tile space-y-3 p-4 sm:p-5">
        <h2 className="font-heading text-2xl font-bold tracking-tight">No votes were cast</h2>
        <p className="lede">This plan closed before anyone voted, so there&apos;s no winner.</p>
        <StartAnother />
      </section>
    );
  }

  return null;
}
