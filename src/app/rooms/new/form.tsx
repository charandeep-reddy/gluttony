"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/form/action-form";
import { Field, FieldInput, FieldSelect, FormError } from "@/components/form/fields";
import { PlaceFields } from "@/components/form/place-fields";
import { ProfileLinkHint } from "@/components/profile-link-hint";
import { SelectableTile } from "@/components/ui/selectable-tile";
import { UsernamePicker } from "@/components/username-picker";
import {
  createPlaceInline,
  createRoom,
  type CreatePlaceInlineState,
} from "../actions";

const placeInitial: CreatePlaceInlineState = {};

type PlaceOpt = { id: number; name: string; cityId: number; cityName: string };
type CityOpt = { id: number; name: string };
type GroupOpt = { id: number; name: string; memberCount: number };

const MAX_LABEL = 60;
const MAX_CHOICES = 12;

export function NewRoomForm({
  places: initialPlaces,
  cities: cityOptions,
  groups,
  closeFriendsCount,
  savedPlaces: initialSavedPlaces,
  selfUsername,
  signedIn,
  initialPlaceId,
}: {
  places: PlaceOpt[];
  cities: CityOpt[];
  groups: GroupOpt[];
  closeFriendsCount: number;
  savedPlaces: PlaceOpt[];
  /** Null for a guest host — there's no profile to exclude from invites. */
  selfUsername: string | null;
  signedIn: boolean;
  initialPlaceId?: number;
}) {
  const [placeState, placeAction, placePending] = useActionState(
    createPlaceInline,
    placeInitial,
  );
  const [places, setPlaces] = useState(initialPlaces);
  const [selected, setSelected] = useState<number[]>(initialPlaceId ? [initialPlaceId] : []);
  // Two blank rows up front: the room is usable the second the page loads,
  // which is the whole point of the free-text path.
  const [labels, setLabels] = useState<string[]>(["", ""]);
  const [showJournal, setShowJournal] = useState(!!initialPlaceId);
  const [selectedGroups, setSelectedGroups] = useState<number[]>([]);
  const [inviteCloseFriends, setInviteCloseFriends] = useState(false);
  const [showNewPlace, setShowNewPlace] = useState(false);
  const [placeFlash, setPlaceFlash] = useState<string | null>(null);

  const citiesFromPlaces = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of cityOptions) map.set(c.id, c.name);
    for (const p of places) map.set(p.cityId, p.cityName);
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [places, cityOptions]);

  const [cityId, setCityId] = useState<number | "">(
    () => initialPlaces.find((p) => p.id === initialPlaceId)?.cityId ?? citiesFromPlaces[0]?.id ?? "",
  );

  // A place was just created inline: add it, select it, close the sub-form.
  // Handled while rendering (once per created place) rather than in an effect.
  const [handledPlaceId, setHandledPlaceId] = useState<number | null>(null);
  const created = placeState.place;
  if (created && created.id !== handledPlaceId) {
    setHandledPlaceId(created.id);
    setPlaces((prev) => (prev.some((p) => p.id === created.id) ? prev : [...prev, created]));
    setSelected((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
    setCityId(created.cityId);
    setShowNewPlace(false);
    setPlaceFlash(`Added ${created.name}`);
  }

  useEffect(() => {
    if (!placeFlash) return;
    const t = setTimeout(() => setPlaceFlash(null), 2000);
    return () => clearTimeout(t);
  }, [placeFlash]);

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

  const busy = placePending;

  const filledLabels = useMemo(() => {
    const seen = new Set<string>();
    return labels
      .map((l) => l.trim())
      .filter((l) => {
        const key = l.toLowerCase();
        if (!l || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [labels]);

  const choiceCount = filledLabels.length + selected.length;
  const canSubmit = choiceCount >= 2 && choiceCount <= MAX_CHOICES;

  const setLabelAt = (index: number, value: string) => {
    setLabels((prev) => prev.map((l, i) => (i === index ? value : l)));
  };

  const addLabel = () => {
    setLabels((prev) => (prev.length >= MAX_CHOICES ? prev : [...prev, ""]));
  };

  const removeLabelAt = (index: number) => {
    setLabels((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));
  };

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

  const submitNewPlace = () => {
    const root = document.getElementById("inline-new-place-fields");
    if (!root) return;
    const fd = new FormData();
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      "input[name], select[name], textarea[name]",
    ).forEach((el) => {
      if (el instanceof HTMLInputElement && el.type === "checkbox" && !el.checked) return;
      fd.set(el.name, el.value);
    });
    placeAction(fd);
  };

  const newPlaceBlock = showNewPlace ? (
    <div
      id="inline-new-place-fields"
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
            journal
          </Link>{" "}
          first.
        </p>
      ) : (
        <>
          <fieldset
            disabled={placePending}
            className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0 disabled:opacity-70"
          >
            <PlaceFields
              cities={cityOptions}
              showImage={false}
              cityDefault={cityId === "" ? cityOptions[0]!.id : cityId}
            />
          </fieldset>
          <FormError message={placeState.error} />
          <Button
            type="button"
            disabled={placePending}
            onClick={submitNewPlace}
            className="min-h-11 md:h-9 md:min-h-0"
          >
            {placePending ? "Adding…" : "Add place"}
          </Button>
        </>
      )}
    </div>
  ) : null;

  return (
    <div className="space-y-8 pb-24 md:pb-0">
      <ActionForm
        action={createRoom}
        gap="gap-8"
        submitLabel="Create plan"
        pendingLabel="Creating…"
        submitDisabled={!canSubmit}
        fieldsetDisabled={busy}
        hideSubmit
        className="pb-2"
        hiddenFields={
          <>
            {selected.map((id) => (
              <input key={id} type="hidden" name="placeIds" value={id} />
            ))}
            {filledLabels.map((label) => (
              <input key={`l-${label}`} type="hidden" name="labels" value={label} />
            ))}
            {selectedGroups.map((id) => (
              <input key={`g-${id}`} type="hidden" name="groupIds" value={id} />
            ))}
            {inviteCloseFriends ? (
              <input type="hidden" name="inviteCloseFriends" value="1" />
            ) : null}
          </>
        }
        footer={(state, pending) => (
          <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border/60 bg-background/95 px-4 py-3 backdrop-blur-md md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
            <div className="mx-auto flex max-w-xl items-center gap-3">
              <p className="meta min-w-0 flex-1 truncate">
                {choiceCount < 2
                  ? "Add at least 2 choices"
                  : choiceCount > MAX_CHOICES
                    ? `Up to ${MAX_CHOICES} choices`
                    : `${choiceCount} choices`}
              </p>
              <Button
                type="submit"
                disabled={busy || pending || !canSubmit}
                className="min-h-11 shrink-0"
              >
                {pending ? "Creating…" : "Create plan"}
              </Button>
            </div>
          </div>
        )}
      >
        <Field label="Title">
          <FieldInput name="title" required placeholder="Friday dinner" />
        </Field>

        <div className="space-y-3">
          <p className="meta">Choices</p>
          <ul className="space-y-2">
            {labels.map((label, i) => (
              <li key={i} className="flex items-center gap-2">
                {/* Unnamed on purpose — the trimmed, de-duplicated values go
                    up through the hidden `labels` inputs instead. */}
                <FieldInput
                  value={label}
                  maxLength={MAX_LABEL}
                  onChange={(e) => setLabelAt(i, e.target.value)}
                  placeholder={i === 0 ? "Biryani" : i === 1 ? "Pizza" : "Something else"}
                  className="flex-1"
                />
                {labels.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => removeLabelAt(i)}
                    aria-label={`Remove choice ${i + 1}`}
                    className="min-h-11 shrink-0 px-3 text-muted-foreground md:h-9 md:min-h-0"
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            disabled={busy || labels.length >= MAX_CHOICES}
            onClick={addLabel}
            className="min-h-11 md:h-9 md:min-h-0"
          >
            Add choice
          </Button>
        </div>

        {/* Catalog choices complement the free-text options for every host. */}
        {places.length > 0 && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setShowJournal((v) => !v)}
              className="min-h-11 px-0 text-primary md:h-9 md:min-h-0"
            >
              {showJournal ? "Hide places" : "Add places from the directory"}
            </Button>
          </div>
        )}

        {showJournal && citiesFromPlaces.length > 0 && (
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

        {signedIn && showJournal && savedForCity.length > 0 && (
          <div className="space-y-3">
            <p className="meta">
              From visit next
              {currentCityName ? ` · ${currentCityName}` : null}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {savedForCity.map((p) => (
                <li key={`saved-${p.id}`}>
                  <SelectableTile
                    selected={selected.includes(p.id)}
                    onToggle={() => toggle(p.id)}
                    disabled={busy}
                    title={p.name}
                    meta={p.cityName}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        {showJournal && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="meta">More places ({selected.length} selected)</p>
            {signedIn && <Button
              type="button"
              variant="outline"
              disabled={busy || cityOptions.length === 0}
              onClick={() => setShowNewPlace((v) => !v)}
              className="min-h-11 md:h-9 md:min-h-0"
            >
              {showNewPlace ? "Cancel new place" : "New place"}
            </Button>}
          </div>
          {placeFlash && (
            <p className="text-sm font-medium text-primary">{placeFlash}</p>
          )}
          {newPlaceBlock}
          {places.length === 0 && !showNewPlace ? (
            <p className="lede">
              No places yet — add one here so you can start a room.
            </p>
          ) : catalogPlaces.length === 0 && savedForCity.length === 0 && !showNewPlace ? (
            <p className="lede">No places in this city yet — add one above.</p>
          ) : catalogPlaces.length === 0 && !showNewPlace ? (
            <p className="text-sm text-muted-foreground">
              All places in this city are from your visit next list above.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {catalogPlaces.map((p) => (
                <li key={p.id}>
                  <SelectableTile
                    selected={selected.includes(p.id)}
                    onToggle={() => toggle(p.id)}
                    disabled={busy}
                    title={p.name}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        )}

        {/* Invites need a social graph, which needs an account. A guest host
            shares the room by link instead — see the share button on the board. */}
        {signedIn && (
        <Field label="Invite people (optional)">
          <UsernamePicker
            name="invites"
            mode="multi"
            exclude={selfUsername ? [selfUsername] : []}
            placeholder="Search username…"
            disabled={busy}
          />
        </Field>
        )}

        {signedIn && (
        <div className="space-y-3">
          <p className="meta">Close friends</p>
          {closeFriendsCount === 0 ? (
            <ProfileLinkHint
              message="No close friends yet."
              linkText="Add them in Settings"
              href="/profile#close-friends"
            />
          ) : (
            <SelectableTile
              selected={inviteCloseFriends}
              onToggle={() => setInviteCloseFriends((v) => !v)}
              disabled={busy}
              title="Invite Close friends"
              meta={`${closeFriendsCount} ${closeFriendsCount === 1 ? "person" : "people"}`}
            />
          )}
        </div>
        )}

        {signedIn && (
        <div className="space-y-3">
          <p className="meta">Invite groups (optional)</p>
          {groups.length === 0 ? (
            <ProfileLinkHint
              message="No groups yet."
              linkText="Create one in Settings"
              href="/profile#groups"
            />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {groups.map((g) => (
                <li key={g.id}>
                  <SelectableTile
                    selected={selectedGroups.includes(g.id)}
                    onToggle={() => toggleGroup(g.id)}
                    disabled={busy}
                    title={g.name}
                    meta={`${g.memberCount} ${g.memberCount === 1 ? "member" : "members"}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        )}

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
              After voting, everyone can see which names picked each choice.
            </span>
          </span>
        </label>
      </ActionForm>
    </div>
  );
}
