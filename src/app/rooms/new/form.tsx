"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FieldSelect, FormError } from "@/components/admin/fields";
import { UsernamePicker } from "@/components/username-picker";
import { createRoom, type RoomActionState } from "../actions";
import { cn } from "@/lib/utils";

const initial: RoomActionState = {};

type PlaceOpt = { id: number; name: string; cityId: number; cityName: string };
type GroupOpt = { id: number; name: string; memberCount: number };

export function NewRoomForm({
  places,
  groups,
  selfUsername,
}: {
  places: PlaceOpt[];
  groups: GroupOpt[];
  selfUsername: string;
}) {
  const [state, action, pending] = useActionState(createRoom, initial);
  const [selected, setSelected] = useState<number[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<number[]>([]);

  const cities = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of places) map.set(p.cityId, p.cityName);
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [places]);

  const [cityId, setCityId] = useState<number | "">(() => cities[0]?.id ?? "");

  const visiblePlaces = useMemo(() => {
    if (cityId === "") return places;
    return places.filter((p) => p.cityId === cityId);
  }, [places, cityId]);

  const toggle = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleGroup = (id: number) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const onCityChange = (value: string) => {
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
    <form action={action} className="space-y-8">
      {selected.map((id) => (
        <input key={id} type="hidden" name="placeIds" value={id} />
      ))}
      {selectedGroups.map((id) => (
        <input key={`g-${id}`} type="hidden" name="groupIds" value={id} />
      ))}

      <Field label="Title">
        <FieldInput name="title" required placeholder="Friday dinner" />
      </Field>

      {cities.length > 0 && (
        <Field label="City">
          <FieldSelect
            value={cityId === "" ? "" : String(cityId)}
            onChange={(e) => onCityChange(e.target.value)}
            disabled={pending}
          >
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FieldSelect>
        </Field>
      )}

      <div className="space-y-3">
        <p className="meta">Places ({selected.length} selected)</p>
        {selected.length < 2 && places.length > 0 && (
          <p className="text-sm text-muted-foreground">Pick at least two places.</p>
        )}
        {places.length === 0 ? (
          <p className="lede">Add places in the desk first.</p>
        ) : visiblePlaces.length === 0 ? (
          <p className="lede">No places in this city yet.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {visiblePlaces.map((p) => {
              const on = selected.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => toggle(p.id)}
                    className={cn(
                      "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all",
                      on && "ring-2 ring-primary/70",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-heading font-semibold">{p.name}</p>
                    </div>
                    <span className={on ? "chip-accent" : "chip"}>{on ? "In" : "Add"}</span>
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
          disabled={pending}
        />
      </Field>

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
                    className={cn(
                      "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all",
                      on && "ring-2 ring-primary/70",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-heading font-semibold">{g.name}</p>
                      <p className="meta mt-1">
                        {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                      </p>
                    </div>
                    <span className={on ? "chip-accent" : "chip"}>{on ? "In" : "Add"}</span>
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

      <FormError message={state.error} />

      <Button type="submit" disabled={pending || selected.length < 2}>
        {pending ? "Creating…" : "Create room"}
      </Button>
    </form>
  );
}
