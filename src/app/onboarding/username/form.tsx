"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/admin/fields";
import { claimUsername, type AuthState } from "@/app/login/actions";

const initial: AuthState = {};

export function UsernameForm() {
  const [state, action, pending] = useActionState(claimUsername, initial);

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
            placeholder="hungry_charan"
          />
        </Field>
        <Field label="Display name">
          <FieldInput
            name="displayName"
            maxLength={40}
            placeholder="How you show up in rooms"
          />
        </Field>
      </fieldset>
      <FormError message={state.error} id="username-form-error" />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
