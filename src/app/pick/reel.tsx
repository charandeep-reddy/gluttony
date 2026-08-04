"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { MediaImage, MediaFallback } from "@/components/media-image";
import { placeHref } from "@/lib/links";
import { cn } from "@/lib/utils";

export type PickPlace = {
  id: number;
  name: string;
  slug: string;
  address: string;
  citySlug: string;
  image?: string | null;
};

export type PickCity = {
  id: number;
  name: string;
  slug: string;
};

const ITEM_H = 72;
const VISIBLE = 3;
const SPIN_MS = 3600;

type Phase = "idle" | "spinning" | "landed";

function randomInt(max: number): number {
  if (max <= 0) return 0;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! % max;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export function PlaceReel({
  cities,
  placesByCityId,
}: {
  cities: PickCity[];
  placesByCityId: Record<number, PickPlace[]>;
}) {
  const [cityId, setCityId] = useState<number | "">(cities[0]?.id ?? "");
  const [phase, setPhase] = useState<Phase>("idle");
  const [winner, setWinner] = useState<PickPlace | null>(null);
  const [strip, setStrip] = useState<PickPlace[]>([]);
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastId = useRef<number | null>(null);

  const places = useMemo(() => {
    if (cityId === "") return [];
    return placesByCityId[cityId] ?? [];
  }, [cityId, placesByCityId]);

  const cityName = cities.find((c) => c.id === cityId)?.name ?? "";

  const spin = () => {
    if (phase === "spinning" || places.length === 0) return;
    clearTimeout(timer.current);

    const pool =
      places.length > 1 && lastId.current != null
        ? places.filter((p) => p.id !== lastId.current)
        : places;
    const pick = pool[randomInt(pool.length)]!;

    const order = shuffle(places);
    const loops = 7 + randomInt(6);
    const copies = loops + 4;
    const nextStrip = Array.from({ length: copies }, () => order).flat();
    const indexInOrder = order.findIndex((p) => p.id === pick.id);
    const targetIndex = order.length * loops + indexInOrder;
    const targetOffset = targetIndex * ITEM_H - ITEM_H;

    setStrip(nextStrip);
    setWinner(null);
    setPhase("spinning");
    setAnimate(false);
    setOffset(0);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimate(true);
        setOffset(targetOffset);
      });
    });

    timer.current = setTimeout(() => {
      lastId.current = pick.id;
      setWinner(pick);
      setPhase("landed");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(18);
        } catch {
          /* ignore */
        }
      }
    }, SPIN_MS + 80);
  };

  const displayStrip = strip.length > 0 ? strip : places;

  return (
    <div className="space-y-8">
      <div className="relative -mx-4 sm:mx-0">
        <div
          className="flex justify-start gap-2 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
          role="group"
          aria-label="City"
        >
        {cities.map((c) => {
          const active = cityId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={phase === "spinning"}
              onClick={() => {
                setCityId(c.id);
                setPhase("idle");
                setWinner(null);
                setStrip([]);
                setOffset(0);
                setAnimate(false);
                lastId.current = null;
              }}
              className={cn(
                "inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-4 text-sm font-semibold transition-all",
                active
                  ? "bg-primary text-primary-foreground shadow-[var(--glow-primary)]"
                  : "bg-secondary text-secondary-foreground hover:bg-accent",
              )}
            >
              {c.name}
            </button>
          );
        })}
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent sm:hidden"
          aria-hidden
        />
      </div>

      {places.length === 0 ? (
        <EmptyState title="No places in this city yet" description="Add a few stops, then come back to spin." />
      ) : (
        <>
          <div className="relative mx-auto max-w-lg overflow-hidden rounded-3xl bg-card shadow-[var(--shadow-tile)] ring-1 ring-border/60">
            {/* Selection window */}
            <div
              className="pointer-events-none absolute inset-x-3 z-10 rounded-2xl border-2 border-primary/80 bg-primary/5 shadow-[var(--glow-primary)]"
              style={{ top: ITEM_H, height: ITEM_H }}
              aria-hidden
            />
            <div
              className="relative overflow-hidden"
              style={{ height: ITEM_H * VISIBLE }}
              aria-live="polite"
              aria-busy={phase === "spinning"}
            >
              <ul
                className={cn("will-change-transform", animate && "transition-transform")}
                style={{
                  transform: `translateY(-${offset}px)`,
                  transitionDuration: animate ? `${SPIN_MS}ms` : "0ms",
                  transitionTimingFunction: animate
                    ? "cubic-bezier(0.08, 0.75, 0.08, 1)"
                    : undefined,
                }}
              >
                {displayStrip.map((place, i) => {
                  const isWinner = winner?.id === place.id && phase === "landed";
                  return (
                    <li
                      key={`${place.id}-${i}`}
                      className="flex items-center gap-3 px-4"
                      style={{ height: ITEM_H }}
                    >
                      {place.image ? (
                        <MediaImage
                          src={place.image}
                          alt=""
                          variant="thumb"
                          className="size-12 sm:size-12"
                        />
                      ) : (
                        <MediaFallback label={place.name} variant="thumb" className="size-12" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate font-heading text-lg font-semibold sm:text-xl",
                            isWinner && "text-primary",
                          )}
                        >
                          {place.name}
                        </p>
                        <p className="meta truncate">{place.address}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-12 bg-gradient-to-b from-card to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-12 bg-gradient-to-t from-card to-transparent" />
          </div>

          <div className="flex flex-col items-center gap-4">
            <Button
              type="button"
              size="lg"
              onClick={spin}
              disabled={phase === "spinning"}
              className="min-w-[12rem]"
            >
              {phase === "spinning" ? "Spinning…" : phase === "landed" ? "Spin again" : "Spin"}
            </Button>

            {phase === "idle" && (
              <p className="meta text-center">
                Pure chance · {places.length} places in {cityName}
              </p>
            )}
          </div>

          {phase === "landed" && winner && (
            <div className="tile mx-auto max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-500">
              {winner.image ? (
                <MediaImage
                  src={winner.image}
                  alt={winner.name}
                  variant="card"
                  className="rounded-none rounded-t-2xl"
                />
              ) : (
                <MediaFallback
                  label={winner.name}
                  className="rounded-none rounded-t-2xl"
                />
              )}
              <div className="space-y-4 p-5 text-center sm:p-6">
                <p className="meta">Tonight</p>
                <h2 className="font-heading text-2xl font-bold text-primary sm:text-3xl">
                  {winner.name}
                </h2>
                <p className="text-sm text-muted-foreground">{winner.address}</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                  <Link
                    href={placeHref(winner.citySlug, winner.slug)}
                    className={cn(buttonVariants(), "w-full sm:w-auto")}
                  >
                    Open place
                  </Link>
                  <Link
                    href="/rooms/new"
                    className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}
                  >
                    <Users className="size-3.5" />
                    Start a room
                  </Link>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
