"use client";

import { ActionForm } from "@/components/form/action-form";
import { UsernameFields } from "@/components/form/username-fields";
import { claimUsername } from "@/app/login/actions";

export function UsernameForm() {
  return (
    <ActionForm
      action={claimUsername}
      gap="gap-5"
      submitLabel="Continue"
      submitClassName="w-full"
      errorId="username-form-error"
    >
      {(state) => (
        <UsernameFields
          usernamePlaceholder="hungry_charan"
          errorId="username-form-error"
          hasError={Boolean(state.error)}
          fieldErrors={state.fieldErrors}
        />
      )}
    </ActionForm>
  );
}
