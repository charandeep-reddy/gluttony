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
    <form action={formAction} className="space-y-6">
      {children}
      <FormError message={state.error} id="submit-form-error" />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
