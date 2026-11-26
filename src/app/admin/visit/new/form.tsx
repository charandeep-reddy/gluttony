"use client";

import { useEffect, useRef, useState } from "react";
import { createVisitWithItems } from "@/app/admin/actions";
import {
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  RatingSelect,
} from "@/components/form/fields";
import { ActionForm } from "@/components/form/action-form";
import { PlaceFields } from "@/components/form/place-fields";
import { ImagePicker } from "@/components/admin/image-picker";
import { VisibilityField } from "@/components/form/visibility-field";
import { DishFields } from "@/components/form/dish-fields";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";

type City = { id: number; name: string };
type PlaceOption = { id: number; name: string; cityName: string };

type DishRow = { key: string };

export function VisitForm({
  cities,
  places,
  defaultPlaceId,
  recentPlaceIds = [],
  canPostPhotos = false,
}: {
  cities: City[];
  places: PlaceOption[];
  defaultPlaceId?: number;
  recentPlaceIds?: number[];
  canPostPhotos?: boolean;
}) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [dishes, setDishes] = useState<DishRow[]>([]);
  const [showNote, setShowNote] = useState(false);
  const focusKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const key = focusKeyRef.current;
    if (!key) return;
    focusKeyRef.current = null;
    const el = document.querySelector<HTMLInputElement>(`input[data-dish-key="${key}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus();
  }, [dishes]);

  return (
    <ActionForm action={createVisitWithItems} submitLabel="Save to journal">
      <input type="hidden" name="placeMode" value={mode} />
      <input type="hidden" name="itemCount" value={dishes.length} />

      <SegmentedControl
        value={mode}
        onChange={setMode}
        ariaLabel="Place mode"
        role="tablist"
        options={[
          { value: "existing", label: "Existing place" },
          { value: "new", label: "New place" },
        ]}
      />

      {mode === "existing" ? (
        <Field label="Place">
          <FieldSelect
            name="placeId"
            required
            defaultValue={defaultPlaceId ? String(defaultPlaceId) : ""}
          >
            <option value="" disabled>
              Select a place…
            </option>
            {recentPlaceIds.length > 0 ? (
              <optgroup label="Recent">
                {places
                  .filter((p) => recentPlaceIds.includes(p.id))
                  .map((p) => (
                    <option key={`recent-${p.id}`} value={p.id}>
                      {p.name} — {p.cityName}
                    </option>
                  ))}
              </optgroup>
            ) : null}
            <optgroup label={recentPlaceIds.length > 0 ? "All places" : "Places"}>
              {places
                .filter((p) => !recentPlaceIds.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.cityName}
                  </option>
                ))}
            </optgroup>
          </FieldSelect>
        </Field>
      ) : (
        <div className="space-y-6 border border-border p-4">
          <p className="meta">New place</p>
          <PlaceFields
            cities={cities}
            names={{
              name: "placeName",
              image: "placeImage",
            }}
            required={mode === "new"}
          />
        </div>
      )}

      <Field label="Visit date">
        <FieldInput
          name="date"
          type="date"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
        />
      </Field>
      <Field label="Visit rating">
        <RatingSelect name="rating" defaultValue={0} />
      </Field>

      {showNote ? (
        <Field label="Visit note">
          <FieldTextarea name="review" rows={3} placeholder="How was the room, the service…" />
        </Field>
      ) : (
        <button
          type="button"
          className="text-sm font-medium text-primary underline-offset-2 hover:underline"
          onClick={() => setShowNote(true)}
        >
          Add note
        </button>
      )}

      {canPostPhotos ? (
        <div className="space-y-1.5">
          <ImagePicker name="visitPhoto" label="Photo for the feed" />
          <p className="meta">Public visits with a photo appear in Latest. Close friends visits never do.</p>
        </div>
      ) : null}

      <VisibilityField />

      <div className="rule" />

      <div className="space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl">Dishes</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const key = crypto.randomUUID();
              focusKeyRef.current = key;
              setDishes((d) => [...d, { key }]);
            }}
          >
            {dishes.length === 0 ? "Add dishes" : "Add dish"}
          </Button>
        </div>

        {dishes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Optional — save the visit with just a place and rating.
          </p>
        ) : (
          dishes.map((dish, i) => (
            <DishFields
              key={dish.key}
              index={i}
              dishKey={dish.key}
              showRemove
              onRemove={() => setDishes((d) => d.filter((x) => x.key !== dish.key))}
            />
          ))
        )}
      </div>
    </ActionForm>
  );
}
