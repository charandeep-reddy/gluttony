"use client";

import { useMemo, useRef, useState, useTransition } from "react";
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
const SPIN_MS = 3200;
const LOOPS = 8;

type Phase = "idle" | "spinning" | "landed";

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
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [, startTransition] = useTransition();

  const places = useMemo(() => {
    if (cityId === "") return [];
    return placesByCityId[cityId] ?? [];
  }, [cityId, placesByCityId]);

  const strip = useMemo(() => {
    if (places.length === 0) return [] as PickPlace[];
    const copies = Math.max(LOOPS + 2, 10);
    return Array.from({ length: copies }, () => places).flat();
  }, [places]);

  const spin = () => {
    if (phase === "spinning" || places.length === 0) return;
    clearTimeout(timer.current);

    const pick = places[Math.floor(Math.random() * places.length)]!;
    const base = places.length * LOOPS;
    const indexInSet = places.findIndex((p) => p.id === pick.id);
    const targetIndex = base + indexInSet;
    // Center the chosen item in the 3-row window (middle row)
    const targetOffset = targetIndex * ITEM_H - ITEM_H;

    setWinner(null);
    setPhase("spinning");
    setAnimate(false);
    setOffset(0);

    // Next frame: enable transition and move to target
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimate(true);
        setOffset(targetOffset);
      });
    });

    timer.current = setTimeout(() => {
      startTransition(() => {
        setWinner(pick);
        setPhase("landed");
      });
    }, SPIN_MS + 50);
  };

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
            setOffset(0);
            setAnimate(false);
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
            {/* Center highlight band */}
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
                className={cn(
                  "will-change-transform",
                  animate && "transition-transform ease-out",
                )}
                style={{
                  transform: `translateY(-${offset}px)`,
                  transitionDuration: animate ? `${SPIN_MS}ms` : "0ms",
                  transitionTimingFunction: animate
                    ? "cubic-bezier(0.12, 0.75, 0.12, 1)"
                    : undefined,
                }}
              >
                {strip.map((place, i) => (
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
