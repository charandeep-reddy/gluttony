"use client";

import { useState } from "react";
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
}: {
  cities: City[];
  places: PlaceOption[];
}) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [dishes, setDishes] = useState<DishRow[]>([{ key: crypto.randomUUID() }]);

  return (
    <SubmitForm action={createVisitWithItems} submitLabel="Publish visit">
      <input type="hidden" name="placeMode" value={mode} />
      <input type="hidden" name="itemCount" value={dishes.length} />

      <div className="flex rounded-full bg-secondary p-1">
        <button
          type="button"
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
          <FieldSelect name="placeId" required defaultValue="">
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

      <div className="rule pt-2" />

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
      <Field label="Visit note">
        <FieldTextarea name="review" rows={3} placeholder="How was the room, the service…" />
      </Field>

      <div className="rule" />

      <div className="space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl">Dishes</h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDishes((d) => [...d, { key: crypto.randomUUID() }])}
          >
            Add dish
          </Button>
        </div>

        {dishes.map((dish, i) => (
          <div key={dish.key} className="space-y-4 border border-border p-4">
            <div className="flex items-center justify-between">
              <p className="meta">Dish {i + 1}</p>
              {dishes.length > 1 && (
                <button
                  type="button"
                  className="meta hover:text-destructive"
                  onClick={() => setDishes((d) => d.filter((x) => x.key !== dish.key))}
                >
                  Remove
                </button>
              )}
            </div>
            <Field label="Name">
              <FieldInput name={`item_${i}_name`} placeholder="What you ordered" />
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
        ))}
      </div>
    </SubmitForm>
  );
}
