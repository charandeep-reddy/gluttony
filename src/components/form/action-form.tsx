"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/form/fields";
import { cn } from "@/lib/utils";

export type FormActionState = {
  error?: string;
  ok?: boolean;
  fieldErrors?: Record<string, string>;
};

const initial: FormActionState = {};

export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  pendingLabel = "Saving…",
  gap = "gap-6",
  className,
  fieldsetClassName,
  errorId = "form-error",
  submitDisabled = false,
  submitClassName,
  formKey,
  onSuccess,
  footer,
  hiddenFields,
  header,
  fieldsetDisabled,
  hideSubmit,
}: {
  action: (prev: FormActionState, formData: FormData) => Promise<FormActionState>;
  children: ReactNode | ((state: FormActionState, pending: boolean) => ReactNode);
  submitLabel?: string;
  pendingLabel?: string;
  gap?: string;
  className?: string;
  fieldsetClassName?: string;
  errorId?: string;
  submitDisabled?: boolean;
  submitClassName?: string;
  formKey?: string | number;
  onSuccess?: (state: FormActionState) => void;
  footer?: ReactNode | ((state: FormActionState, pending: boolean) => ReactNode);
  hiddenFields?: ReactNode;
  header?: ReactNode;
  fieldsetDisabled?: boolean;
  hideSubmit?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initial);

  useEffect(() => {
    if (!state.error && !state.fieldErrors) return;
    const invalid = document.querySelector<HTMLElement>(
      "form [aria-invalid='true'], form :invalid",
    );
    if (invalid) {
      invalid.focus();
      return;
    }
    document.getElementById(errorId)?.focus();
  }, [state.error, state.fieldErrors, errorId]);

  useEffect(() => {
    if (state.ok && !state.error) onSuccess?.(state);
  }, [state, onSuccess]);

  const footerContent =
    typeof footer === "function" ? footer(state, pending) : footer;
  const disabled = pending || fieldsetDisabled;
  const body = typeof children === "function" ? children(state, pending) : children;

  return (
    <form
      key={formKey}
      action={formAction}
      className={cn("flex flex-col", gap, className)}
      aria-busy={pending}
    >
      {header}
      {hiddenFields}
      <fieldset
        disabled={disabled}
        className={cn(
          "m-0 flex min-w-0 flex-col border-0 p-0 disabled:opacity-70",
          gap,
          fieldsetClassName,
        )}
      >
        {body}
      </fieldset>
      <FormError message={state.error} id={errorId} />
      {footerContent}
      {!hideSubmit ? (
        <Button
          type="submit"
          disabled={disabled || submitDisabled}
          className={submitClassName}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      ) : null}
    </form>
  );
}
