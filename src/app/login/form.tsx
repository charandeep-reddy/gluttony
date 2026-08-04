"use client";

import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { Field, FieldInput } from "@/components/form/fields";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { login, signup } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const action = mode === "login" ? login : signup;

  return (
    <div className="space-y-6">
      <SegmentedControl
        value={mode}
        onChange={setMode}
        ariaLabel="Auth mode"
        options={[
          { value: "login", label: "Sign in" },
          { value: "signup", label: "Sign up" },
        ]}
      />

      <ActionForm
        action={action}
        gap="gap-5"
        formKey={mode}
        errorId="login-form-error"
        submitClassName="w-full"
        submitLabel={mode === "login" ? "Sign in" : "Create account"}
        pendingLabel={mode === "login" ? "Signing in…" : "Creating…"}
        hiddenFields={<input type="hidden" name="next" value={next} />}
      >
        <Field label="Email">
          <FieldInput
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={undefined}
          />
        </Field>

        <Field label="Password">
          <FieldInput
            type="password"
            name="password"
            required
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={6}
            placeholder="••••••••"
          />
        </Field>

        {mode === "signup" && (
          <Field label="Confirm password">
            <FieldInput
              type="password"
              name="confirmPassword"
              required
              autoComplete="new-password"
              minLength={6}
              placeholder="••••••••"
            />
          </Field>
        )}
      </ActionForm>
    </div>
  );
}
