"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, FieldSelect } from "@/components/admin/fields";
import { placeHref } from "@/lib/links";
import { cn } from "@/lib/utils";

export type PickPlace = {
  id: number;
  name: string;
  slug: string;
  address: string;
  citySlug: string;
};

export type PickCity = {
  id: number;
  name: string;
  slug: string;
};

const ITEM_H = 56;
const VISIBLE = 3;
const SPIN_MS = 3400;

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

  const spin = () => {
    if (phase === "spinning" || places.length === 0) return;
    clearTimeout(timer.current);

    // Avoid repeating the last result when there is more than one place.
    const pool =
      places.length > 1 && lastId.current != null
        ? places.filter((p) => p.id !== lastId.current)
        : places;
    const pick = pool[randomInt(pool.length)]!;

    // Fresh shuffled reel each spin so travel path and neighbors change.
    const order = shuffle(places);
    const loops = 7 + randomInt(6); // 7–12 full cycles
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
    }, SPIN_MS + 80);
  };

  const displayStrip = strip.length > 0 ? strip : places;

  return (
    <div className="space-y-8">
      <Field label="City">
        <FieldSelect
          value={cityId === "" ? "" : String(cityId)}
          disabled={phase === "spinning"}
          onChange={(e) => {
            const next = e.target.value ? Number(e.target.value) : "";
            setCityId(next);
            setPhase("idle");
            setWinner(null);
            setStrip([]);
            setOffset(0);
            setAnimate(false);
            lastId.current = null;
          }}
        >
          {cities.length === 0 && (
            <option value="" disabled>
              No cities yet
            </option>
          )}
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FieldSelect>
      </Field>

      {places.length === 0 ? (
        <p className="lede border-t border-border py-8">No places in this city yet.</p>
      ) : (
        <>
          <div className="relative border-2 border-foreground bg-card">
            <div
              className="pointer-events-none absolute inset-x-0 z-10 border-y-2 border-primary bg-primary/5"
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
                    ? "cubic-bezier(0.08, 0.7, 0.1, 1)"
                    : undefined,
                }}
              >
                {displayStrip.map((place, i) => (
                  <li
                    key={`${place.id}-${i}`}
                    className="flex items-center justify-between gap-3 border-b border-border/60 px-4"
                    style={{ height: ITEM_H }}
                  >
                    <span
                      className={cn(
                        "truncate font-heading text-xl sm:text-2xl",
                        winner?.id === place.id && phase === "landed" && "text-primary",
                      )}
                    >
                      {place.name}
                    </span>
                    <span className="meta shrink-0 truncate max-w-[40%]">{place.address}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-8 bg-gradient-to-b from-card to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-8 bg-gradient-to-t from-card to-transparent" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={spin} disabled={phase === "spinning"}>
              {phase === "spinning" ? "Spinning…" : phase === "landed" ? "Spin again" : "Spin"}
            </Button>
            {phase === "landed" && winner && (
              <Link
                href={placeHref(winner.citySlug, winner.slug)}
                className="stamp border-foreground bg-foreground text-background hover:bg-primary hover:border-primary"
              >
                Open {winner.name} →
              </Link>
            )}
          </div>

          {phase === "idle" && (
            <p className="meta">Pure chance · {places.length} places in the reel</p>
          )}
          {phase === "landed" && winner && (
            <p className="lede">
              Tonight: <span className="text-foreground">{winner.name}</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
