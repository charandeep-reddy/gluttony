"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/admin/fields";
import { UsernamePicker } from "@/components/username-picker";
import { createRoom, type RoomActionState } from "../actions";
import { cn } from "@/lib/utils";

const initial: RoomActionState = {};

type PlaceOpt = { id: number; name: string; cityName: string };

export function NewRoomForm({
  places,
  selfUsername,
}: {
  places: PlaceOpt[];
  selfUsername: string;
}) {
  const [state, action, pending] = useActionState(createRoom, initial);
  const [selected, setSelected] = useState<number[]>([]);

  const toggle = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <form action={action} className="space-y-8">
      {selected.map((id) => (
        <input key={id} type="hidden" name="placeIds" value={id} />
      ))}

      <Field label="Title">
        <FieldInput name="title" required placeholder="Friday dinner" />
      </Field>

      <div className="space-y-3">
        <p className="meta">Places ({selected.length} selected)</p>
        {places.length === 0 ? (
          <p className="lede">Add places in the desk first.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {places.map((p) => {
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
                      <p className="meta mt-1">{p.cityName}</p>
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

      <Button type="submit" disabled={pending || selected.length === 0}>
        {pending ? "Creating…" : "Create room"}
      </Button>
    </form>
  );
}
