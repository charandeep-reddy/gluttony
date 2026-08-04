import { Field, FieldInput } from "@/components/form/fields";

export const USERNAME_PATTERN = "[a-z0-9_]{3,20}";

export const USERNAME_INPUT_PROPS = {
  minLength: 3,
  maxLength: 20,
  pattern: USERNAME_PATTERN,
  className: "font-mono lowercase",
} as const;

export function UsernameFields({
  usernameDefault,
  displayNameDefault,
  usernamePlaceholder,
  errorId,
  hasError,
}: {
  usernameDefault?: string;
  displayNameDefault?: string;
  usernamePlaceholder?: string;
  errorId?: string;
  hasError?: boolean;
}) {
  const ariaProps = hasError
    ? {
        "aria-invalid": true as const,
        "aria-describedby": errorId,
      }
    : {};

  return (
    <>
      <Field label="Username">
        <FieldInput
          name="username"
          required
          {...USERNAME_INPUT_PROPS}
          defaultValue={usernameDefault}
          placeholder={usernamePlaceholder}
          key={usernameDefault !== undefined ? `username-${usernameDefault}` : undefined}
          {...ariaProps}
        />
      </Field>
      <Field label="Display name">
        <FieldInput
          name="displayName"
          maxLength={40}
          defaultValue={displayNameDefault}
          placeholder="How you show up in rooms"
          key={
            displayNameDefault !== undefined ? `display-${displayNameDefault}` : undefined
          }
          {...ariaProps}
        />
      </Field>
    </>
  );
}
