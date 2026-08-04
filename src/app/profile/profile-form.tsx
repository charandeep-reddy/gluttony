"use client";

import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/form/action-form";
import { UsernameFields } from "@/components/form/username-fields";
import { updateProfile, type ProfileActionState } from "./actions";

export function ProfileForm({
  username,
  displayName,
}: {
  username: string;
  displayName: string;
}) {
  const router = useRouter();

  return (
    <ActionForm
      action={updateProfile}
      gap="gap-5"
      submitLabel="Save changes"
      errorId="profile-form-error"
      onSuccess={() => router.refresh()}
      footer={(state) =>
        state.ok && !state.error ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Saved.
          </p>
        ) : null
      }
    >
      {(state) => (
        <UsernameFields
          usernameDefault={username}
          displayNameDefault={displayName}
          errorId="profile-form-error"
          hasError={Boolean(state.error)}
          fieldErrors={state.fieldErrors}
        />
      )}
    </ActionForm>
  );
}
