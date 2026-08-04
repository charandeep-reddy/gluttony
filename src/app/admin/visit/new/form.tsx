"use client";

import { useEffect, useRef, useState } from "react";
import { createVisitWithItems } from "@/app/admin/actions";
import { ImagePicker } from "@/components/admin/image-picker";
import {
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  RatingSelect,
} from "@/components/admin/fields";
import { SubmitForm } from "@/components/admin/submit-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type City = { id: number; name: string };
type PlaceOption = { id: number; name: string; cityName: string };

type DishRow = { key: string };

export function VisitForm({
  cities,
  places,
  defaultPlaceId,
}: {
  cities: City[];
  places: PlaceOption[];
  defaultPlaceId?: number;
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
    <SubmitForm action={createVisitWithItems} submitLabel="Save to journal">
      <input type="hidden" name="placeMode" value={mode} />
      <input type="hidden" name="itemCount" value={dishes.length} />

      <div
        className="flex rounded-full bg-secondary p-1"
        role="tablist"
        aria-label="Place mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "existing"}
          aria-pressed={mode === "existing"}
          onClick={() => setMode("existing")}
          className={cn(
            "flex-1 rounded-full py-2 text-sm font-semibold transition-colors",
            mode === "existing"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Existing place
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "new"}
          aria-pressed={mode === "new"}
          onClick={() => setMode("new")}
          className={cn(
            "flex-1 rounded-full py-2 text-sm font-semibold transition-colors",
            mode === "new"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          New place
        </button>
      </div>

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
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.cityName}
              </option>
            ))}
          </FieldSelect>
        </Field>
      ) : (
        <div className="space-y-6 border border-border p-4">
          <p className="meta">New place</p>
          <Field label="City">
            <FieldSelect name="cityId" required={mode === "new"} defaultValue="">
              <option value="" disabled>
                Select a city…
              </option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FieldSelect>
          </Field>
          <Field label="Name">
            <FieldInput name="placeName" required={mode === "new"} placeholder="Restaurant name" />
          </Field>
          <Field label="Address">
            <FieldInput name="address" required={mode === "new"} placeholder="Street, area" />
          </Field>
          <Field label="Maps link">
            <FieldInput
              name="mapsUrl"
              type="url"
              required={mode === "new"}
              placeholder="https://maps.app.goo.gl/…"
            />
          </Field>
          <ImagePicker name="placeImage" label="Place image" />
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

      <Field label="Who can see this">
        <FieldSelect name="visibility" defaultValue="public">
          <option value="public">Public — on your profile</option>
          <option value="close_friends">Close friends — only your list</option>
        </FieldSelect>
      </Field>
      <p className="text-sm text-muted-foreground">
        Manage who&apos;s on the list in{" "}
        <a href="/profile" className="font-medium text-primary underline-offset-2 hover:underline">
          Profile → Close friends
        </a>
        .
      </p>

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
            <div key={dish.key} className="space-y-4 border border-border p-4">
              <div className="flex items-center justify-between">
                <p className="meta">Dish {i + 1}</p>
                <button
                  type="button"
                  className="meta hover:text-destructive"
                  onClick={() => setDishes((d) => d.filter((x) => x.key !== dish.key))}
                >
                  Remove
                </button>
              </div>
              <Field label="Name">
                <FieldInput
                  name={`item_${i}_name`}
                  placeholder="What you ordered"
                  data-dish-key={dish.key}
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Price (₹)">
                  <FieldInput name={`item_${i}_price`} type="number" min={0} step={1} />
                </Field>
                <Field label="Rating">
                  <RatingSelect name={`item_${i}_rating`} />
                </Field>
              </div>
              <Field label="Note">
                <FieldTextarea name={`item_${i}_review`} rows={2} />
              </Field>
              <ImagePicker name={`item_${i}_image`} />
            </div>
          ))
        )}
      </div>
    </SubmitForm>
  );
}
