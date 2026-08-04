"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FieldSelect, FormError } from "@/components/admin/fields";
import { UsernamePicker } from "@/components/username-picker";
import {
  createPlaceInline,
  createRoom,
  type CreatePlaceInlineState,
  type RoomActionState,
} from "../actions";
import { cn } from "@/lib/utils";

const initial: RoomActionState = {};
const placeInitial: CreatePlaceInlineState = {};

type PlaceOpt = { id: number; name: string; cityId: number; cityName: string };
type CityOpt = { id: number; name: string };
type GroupOpt = { id: number; name: string; memberCount: number };

export function NewRoomForm({
  places: initialPlaces,
  cities: cityOptions,
  groups,
  closeFriendsCount,
  savedPlaces: initialSavedPlaces,
  selfUsername,
}: {
  places: PlaceOpt[];
  cities: CityOpt[];
  groups: GroupOpt[];
  closeFriendsCount: number;
  savedPlaces: PlaceOpt[];
  selfUsername: string;
}) {
  const [state, action, pending] = useActionState(createRoom, initial);
  const [placeState, placeAction, placePending] = useActionState(
    createPlaceInline,
    placeInitial,
  );
  const [places, setPlaces] = useState(initialPlaces);
  const [selected, setSelected] = useState<number[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<number[]>([]);
  const [inviteCloseFriends, setInviteCloseFriends] = useState(false);
  const [showNewPlace, setShowNewPlace] = useState(false);
  const [placeFlash, setPlaceFlash] = useState<string | null>(null);
  const [, startSelect] = useTransition();

  const citiesFromPlaces = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of cityOptions) map.set(c.id, c.name);
    for (const p of places) map.set(p.cityId, p.cityName);
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [places, cityOptions]);

  const [cityId, setCityId] = useState<number | "">(
    () => citiesFromPlaces[0]?.id ?? "",
  );

  useEffect(() => {
    if (!placeState.place) return;
    const created = placeState.place;
    setPlaces((prev) => {
      if (prev.some((p) => p.id === created.id)) return prev;
      return [...prev, created];
    });
    startSelect(() => {
      setSelected((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id],
      );
      setCityId(created.cityId);
    });
    setShowNewPlace(false);
    setPlaceFlash(`Added ${created.name}`);
    const t = setTimeout(() => setPlaceFlash(null), 2000);
    return () => clearTimeout(t);
  }, [placeState.place]);

  const savedForCity = useMemo(() => {
    if (cityId === "") return [];
    return initialSavedPlaces.filter((p) => p.cityId === cityId);
  }, [initialSavedPlaces, cityId]);

  const savedIdsForCity = useMemo(
    () => new Set(savedForCity.map((p) => p.id)),
    [savedForCity],
  );

  const catalogPlaces = useMemo(() => {
    let list = places;
    if (cityId !== "") {
      list = list.filter((p) => p.cityId === cityId);
    }
    return list.filter((p) => !savedIdsForCity.has(p.id));
  }, [places, cityId, savedIdsForCity]);

  const currentCityName =
    cityId !== "" ? citiesFromPlaces.find((c) => c.id === cityId)?.name : undefined;

  const busy = pending || placePending;

  const toggle = (id: number) => {
    if (busy) return;
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleGroup = (id: number) => {
    if (busy) return;
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const onCityChange = (value: string) => {
    if (busy) return;
    const next = value === "" ? "" : Number(value);
    setCityId(next);
    if (next === "") {
      setSelected([]);
      return;
    }
    const allowed = new Set(
      places.filter((p) => p.cityId === next).map((p) => p.id),
    );
    setSelected((prev) => prev.filter((id) => allowed.has(id)));
  };

  return (
    <div className="space-y-8">
      <form action={action} className="flex flex-col gap-8" aria-busy={pending}>
        {selected.map((id) => (
          <input key={id} type="hidden" name="placeIds" value={id} />
        ))}
        {selectedGroups.map((id) => (
          <input key={`g-${id}`} type="hidden" name="groupIds" value={id} />
        ))}

        <fieldset
          disabled={busy}
          className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0 disabled:opacity-70"
        >
          <Field label="Title">
            <FieldInput name="title" required placeholder="Friday dinner" />
          </Field>

          {citiesFromPlaces.length > 0 && (
            <Field label="City">
              <FieldSelect
                value={cityId === "" ? "" : String(cityId)}
                onChange={(e) => onCityChange(e.target.value)}
              >
                {citiesFromPlaces.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </FieldSelect>
            </Field>
          )}

          {savedForCity.length > 0 && (
            <div className="space-y-3">
              <p className="meta">
                From visit next
                {currentCityName ? ` · ${currentCityName}` : null}
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {savedForCity.map((p) => {
                  const on = selected.includes(p.id);
                  return (
                    <li key={`saved-${p.id}`}>
                      <button
                        type="button"
                        onClick={() => toggle(p.id)}
                        disabled={busy}
                        className={cn(
                          "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all disabled:opacity-70",
                          on && "ring-2 ring-primary/70",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-heading font-semibold">{p.name}</p>
                          <p className="meta mt-1">{p.cityName}</p>
                        </div>
                        <span className={on ? "chip-accent" : "chip"}>
                          {on ? "In" : "Add"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="meta">More places ({selected.length} selected)</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || cityOptions.length === 0}
                onClick={() => setShowNewPlace((v) => !v)}
              >
                {showNewPlace ? "Cancel new place" : "New place"}
              </Button>
            </div>
            {selected.length < 2 && (
              <p className="text-sm text-muted-foreground">Pick at least two places.</p>
            )}
            {placeFlash && (
              <p className="text-sm font-medium text-primary">{placeFlash}</p>
            )}
            {places.length === 0 && !showNewPlace ? (
              <p className="lede">
                No places yet — add one here so you can start a room.
              </p>
            ) : catalogPlaces.length === 0 && savedForCity.length === 0 && !showNewPlace ? (
              <p className="lede">No places in this city yet — add one below.</p>
            ) : catalogPlaces.length === 0 && !showNewPlace ? (
              <p className="text-sm text-muted-foreground">
                All places in this city are from your visit next list above.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {catalogPlaces.map((p) => {
                  const on = selected.includes(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => toggle(p.id)}
                        disabled={busy}
                        className={cn(
                          "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all disabled:opacity-70",
                          on && "ring-2 ring-primary/70",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-heading font-semibold">{p.name}</p>
                        </div>
                        <span className={on ? "chip-accent" : "chip"}>
                          {on ? "In" : "Add"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Field label="Invite people (optional)">
            <UsernamePicker
              name="invites"
              mode="multi"
              exclude={[selfUsername]}
              placeholder="Search username…"
              disabled={busy}
            />
          </Field>

          <div className="space-y-3">
            <p className="meta">Close friends</p>
            {closeFriendsCount === 0 ? (
              <p className="text-sm text-muted-foreground">
                No close friends yet.{" "}
                <Link
                  href="/profile"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Add them on your profile
                </Link>
                .
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setInviteCloseFriends((v) => !v)}
                disabled={busy}
                className={cn(
                  "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all disabled:opacity-70",
                  inviteCloseFriends && "ring-2 ring-primary/70",
                )}
              >
                <div className="min-w-0">
                  <p className="font-heading font-semibold">Invite Close friends</p>
                  <p className="meta mt-1">
                    {closeFriendsCount}{" "}
                    {closeFriendsCount === 1 ? "person" : "people"}
                  </p>
                </div>
                <span className={inviteCloseFriends ? "chip-accent" : "chip"}>
                  {inviteCloseFriends ? "In" : "Add"}
                </span>
              </button>
            )}
            {inviteCloseFriends && (
              <input type="hidden" name="inviteCloseFriends" value="1" />
            )}
          </div>

          <div className="space-y-3">
            <p className="meta">Invite groups (optional)</p>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No groups yet.{" "}
                <Link
                  href="/profile"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Create one on your profile
                </Link>
                .
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {groups.map((g) => {
                  const on = selectedGroups.includes(g.id);
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(g.id)}
                        disabled={busy}
                        className={cn(
                          "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all disabled:opacity-70",
                          on && "ring-2 ring-primary/70",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-heading font-semibold">{g.name}</p>
                          <p className="meta mt-1">
                            {g.memberCount}{" "}
                            {g.memberCount === 1 ? "member" : "members"}
                          </p>
                        </div>
                        <span className={on ? "chip-accent" : "chip"}>
                          {on ? "In" : "Add"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <label className="tile flex cursor-pointer items-start gap-3 p-4">
            <input
              type="checkbox"
              name="showVoters"
              value="1"
              className="mt-1 size-4 accent-primary"
            />
            <span>
              <span className="block text-base font-medium">Show who voted</span>
              <span className="meta mt-1 block">
                After voting, everyone can see which names picked each place.
              </span>
            </span>
          </label>
        </fieldset>

        <FormError message={state.error} />

        <Button type="submit" disabled={busy || selected.length < 2}>
          {pending ? "Creating…" : "Create room"}
        </Button>
      </form>

      {showNewPlace && (
        <form
          action={placeAction}
          className="tile flex flex-col gap-5 border-primary/20 p-4 sm:p-5"
          aria-busy={placePending}
        >
          <div>
            <p className="meta mb-1">New place</p>
            <p className="text-sm text-muted-foreground">
              Added to the journal and selected for this room.
            </p>
          </div>
          {cityOptions.length === 0 ? (
            <p className="lede">
              Add a city in the{" "}
              <Link
                href="/admin/cities/new"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                desk
              </Link>{" "}
              first.
            </p>
          ) : (
            <>
              <fieldset
                disabled={busy}
                className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0 disabled:opacity-70"
              >
                <Field label="City">
                  <FieldSelect
                    name="cityId"
                    required
                    defaultValue={
                      cityId === "" ? String(cityOptions[0]!.id) : String(cityId)
                    }
                  >
                    {cityOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </FieldSelect>
                </Field>
                <Field label="Name">
                  <FieldInput name="name" required placeholder="Restaurant name" />
                </Field>
                <Field label="Address">
                  <FieldInput name="address" required placeholder="Street, area" />
                </Field>
                <Field label="Maps link">
                  <FieldInput
                    name="mapsUrl"
                    type="url"
                    required
                    placeholder="https://maps.app.goo.gl/…"
                  />
                </Field>
              </fieldset>
              <FormError message={placeState.error} />
              <Button type="submit" size="sm" disabled={busy}>
                {placePending ? "Adding…" : "Add place"}
              </Button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
