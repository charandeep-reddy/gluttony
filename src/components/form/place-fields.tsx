import { ImagePicker } from "@/components/admin/image-picker";
import { Field, FieldInput, FieldSelect } from "@/components/form/fields";

type City = { id: number; name: string };

export type PlaceFieldNames = {
  cityId?: string;
  name?: string;
  address?: string;
  mapsUrl?: string;
  image?: string;
};

const DEFAULT_NAMES: Required<PlaceFieldNames> = {
  cityId: "cityId",
  name: "name",
  address: "address",
  mapsUrl: "mapsUrl",
  image: "image",
};

export function PlaceFields({
  cities,
  names: namesProp,
  showImage = true,
  required = true,
  cityDefault = "",
  defaults,
  imageLabel = "Place image",
  imageCurrentUrl,
}: {
  cities: City[];
  names?: PlaceFieldNames;
  showImage?: boolean;
  required?: boolean;
  cityDefault?: string | number;
  defaults?: {
    cityId?: string | number;
    name?: string;
    address?: string;
    mapsUrl?: string;
  };
  imageLabel?: string;
  imageCurrentUrl?: string | null;
}) {
  const names = { ...DEFAULT_NAMES, ...namesProp };
  const cityDefaultValue =
    defaults?.cityId !== undefined
      ? String(defaults.cityId)
      : cityDefault === ""
        ? ""
        : String(cityDefault);

  return (
    <>
      <Field label="City">
        <FieldSelect
          name={names.cityId}
          required={required}
          defaultValue={cityDefaultValue}
        >
          {cityDefaultValue === "" && (
            <option value="" disabled>
              Select a city…
            </option>
          )}
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FieldSelect>
      </Field>
      <Field label="Name">
        <FieldInput
          name={names.name}
          required={required}
          defaultValue={defaults?.name}
          placeholder="Restaurant name"
        />
      </Field>
      <Field label="Address">
        <FieldInput
          name={names.address}
          required={required}
          defaultValue={defaults?.address}
          placeholder="Street, area"
        />
      </Field>
      <Field label="Maps link">
        <FieldInput
          name={names.mapsUrl}
          type="url"
          required={required}
          defaultValue={defaults?.mapsUrl}
          placeholder="https://maps.app.goo.gl/…"
        />
      </Field>
      {showImage ? (
        <ImagePicker
          name={names.image}
          label={imageLabel}
          currentUrl={imageCurrentUrl}
        />
      ) : null}
    </>
  );
}
