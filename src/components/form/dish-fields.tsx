import { ImagePicker } from "@/components/admin/image-picker";
import {
  Field,
  FieldInput,
  FieldTextarea,
  RatingSelect,
} from "@/components/form/fields";

export function DishFields({
  index,
  namePrefix,
  dishKey,
  showRemove = false,
  onRemove,
  defaults,
  imageCurrentUrl,
}: {
  index?: number;
  namePrefix?: string;
  dishKey?: string;
  showRemove?: boolean;
  onRemove?: () => void;
  defaults?: {
    name?: string;
    price?: number | null;
    rating?: number;
    review?: string | null;
  };
  imageCurrentUrl?: string | null;
}) {
  const prefix =
    namePrefix ?? (index !== undefined ? `item_${index}_` : "");
  const nameField = `${prefix}name`;
  const priceField = `${prefix}price`;
  const ratingField = `${prefix}rating`;
  const reviewField = `${prefix}review`;
  const imageField = `${prefix}image`;

  const fields = (
    <>
      {showRemove || index !== undefined ? (
        <div className="flex items-center justify-between">
          {index !== undefined ? (
            <p className="meta">Dish {index + 1}</p>
          ) : (
            <span />
          )}
          {showRemove && onRemove ? (
            <button
              type="button"
              className="meta hover:text-destructive"
              onClick={onRemove}
            >
              Remove
            </button>
          ) : null}
        </div>
      ) : null}
      <Field label="Name">
        <FieldInput
          name={nameField}
          required={index === undefined}
          defaultValue={defaults?.name}
          placeholder={index !== undefined ? "What you ordered" : "Dish name"}
          data-dish-key={dishKey}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Price (₹)">
          <FieldInput
            name={priceField}
            type="number"
            min={0}
            step={1}
            defaultValue={defaults?.price ?? ""}
          />
        </Field>
        <Field label="Rating">
          <RatingSelect name={ratingField} defaultValue={defaults?.rating ?? 0} />
        </Field>
      </div>
      <Field label="Note">
        <FieldTextarea
          name={reviewField}
          rows={index !== undefined ? 2 : 3}
          defaultValue={defaults?.review ?? ""}
        />
      </Field>
      <ImagePicker name={imageField} currentUrl={imageCurrentUrl} />
    </>
  );

  if (index !== undefined || showRemove) {
    return <div className="space-y-4 border border-border p-4">{fields}</div>;
  }

  return <div className="space-y-4">{fields}</div>;
}
