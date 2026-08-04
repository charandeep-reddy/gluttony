"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/admin/fields";
import type { ActionState } from "@/app/admin/actions";

const initial: ActionState = {};

export function SubmitForm({
  action,
  children,
  submitLabel = "Save",
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initial);

  useEffect(() => {
    if (!state.error) return;
    const invalid = document.querySelector<HTMLElement>(
      "form [aria-invalid='true'], form :invalid",
    );
    if (invalid) {
      invalid.focus();
      return;
    }
    document.getElementById("submit-form-error")?.focus();
  }, [state.error]);

  return (
    <form action={formAction} className="flex flex-col gap-6" aria-busy={pending}>
      <fieldset
        disabled={pending}
        className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0 disabled:opacity-70"
      >
        {children}
      </fieldset>
      <FormError message={state.error} id="submit-form-error" />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
