"use client";

import { useState } from "react";
import { createMeal, updateMeal, type MealActionState } from "@/app/admin/meals/actions";
import {
  Field,
  FieldInput,
  FieldTextarea,
  RatingSelect,
} from "@/components/form/fields";
import { ActionForm } from "@/components/form/action-form";
import { VisibilityField } from "@/components/form/visibility-field";
import { ImagePicker } from "@/components/admin/image-picker";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { MealSource } from "@/lib/meals";

export type MealFormDefaults = {
  id?: number;
  title: string;
  date: Date;
  source: MealSource;
  sourceNote: string | null;
  visibility: "public" | "close_friends";
  review: string | null;
  rating: number;
  image: string | null;
};

export function dateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Log a personal meal — cooked at home or ordered in. Taste-first, no nutrition. */
export function MealForm({
  defaults,
  submitLabel = "Log meal",
}: {
  defaults?: MealFormDefaults;
  submitLabel?: string;
}) {
  const [source, setSource] = useState<MealSource>(
    defaults?.source ?? "cooked",
  );
  const [showNote, setShowNote] = useState(!!defaults?.review);
  const action = defaults?.id ? updateMeal : createMeal;

  return (
    <ActionForm action={action} submitLabel={submitLabel}>
      {defaults?.id ? <input type="hidden" name="id" value={defaults.id} /> : null}

      <SegmentedControl
        value={source}
        onChange={setSource}
        ariaLabel="How the meal happened"
        options={[
          { value: "cooked", label: "Cooked at home" },
          { value: "ordered", label: "Ordered in" },
        ]}
      />

      <Field label="What did you eat?">
        <FieldInput
          name="title"
          required
          placeholder="Dal tadka, chicken biryani, chai…"
          defaultValue={defaults?.title}
        />
      </Field>

      <ImagePicker name="image" label="Photo" currentUrl={defaults?.image} />

      {source === "ordered" ? (
        <Field label="Ordered from">
          <FieldInput
            name="sourceNote"
            placeholder="Bawarchi, the corner dosa place…"
            defaultValue={defaults?.sourceNote ?? ""}
          />
        </Field>
      ) : null}

      <Field label="When">
        <FieldInput
          name="date"
          type="date"
          required
          defaultValue={dateInputValue(defaults?.date ?? new Date())}
        />
      </Field>

      <Field label="How was it?">
        <RatingSelect name="rating" defaultValue={defaults?.rating ?? 0} />
      </Field>

      {showNote ? (
        <Field label="Note">
          <FieldTextarea
            name="review"
            rows={3}
            placeholder="Recipe tweak, delivery shoutout, who it fed…"
            defaultValue={defaults?.review ?? ""}
          />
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

      <VisibilityField
        defaultValue={defaults?.visibility ?? "public"}
        showHelper={false}
      />
    </ActionForm>
  );
}

export type { MealActionState };
