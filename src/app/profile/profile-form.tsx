"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/admin/fields";
import { updateProfile, type ProfileActionState } from "./actions";

const initial: ProfileActionState = {};

export function ProfileForm({
  username,
  displayName,
}: {
  username: string;
  displayName: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updateProfile, initial);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <form action={action} className="flex flex-col gap-5" aria-busy={pending}>
      <fieldset
        disabled={pending}
        className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0 disabled:opacity-70"
      >
        <Field label="Username">
          <FieldInput
            name="username"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_]{3,20}"
            className="font-mono lowercase"
            defaultValue={username}
            key={`username-${username}`}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "profile-form-error" : undefined}
          />
        </Field>
        <Field label="Display name">
          <FieldInput
            name="displayName"
            maxLength={40}
            defaultValue={displayName}
            key={`display-${displayName}`}
            placeholder="How you show up in rooms"
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "profile-form-error" : undefined}
          />
        </Field>
      </fieldset>
      <FormError message={state.error} id="profile-form-error" />
      {state.ok && !state.error && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Saved.
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
