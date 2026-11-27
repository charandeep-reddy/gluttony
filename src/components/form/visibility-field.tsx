import Link from "next/link";
import { VISIBILITIES } from "@/lib/visibility";
import { Field, FieldSelect } from "@/components/form/fields";

const VISIBILITY_OPTIONS: Record<(typeof VISIBILITIES)[number], string> = {
  public: "Public — on your profile",
  close_friends: "Close friends — only your list",
};

export function VisibilityField({
  defaultValue = "public",
  showHelper = true,
}: {
  defaultValue?: (typeof VISIBILITIES)[number];
  showHelper?: boolean;
}) {
  return (
    <>
      <Field label="Who can see this">
        <FieldSelect name="visibility" defaultValue={defaultValue}>
          {VISIBILITIES.map((v) => (
            <option key={v} value={v}>
              {VISIBILITY_OPTIONS[v]}
            </option>
          ))}
        </FieldSelect>
      </Field>
      {showHelper ? (
        <p className="text-sm text-muted-foreground">
          Manage who&apos;s on the list in{" "}
          <Link
            href="/profile#close-friends"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Settings → Close friends
          </Link>
          .
        </p>
      ) : null}
    </>
  );
}
