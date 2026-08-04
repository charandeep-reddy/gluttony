"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/admin/fields";
import { login, signup, type AuthState } from "./actions";
import { cn } from "@/lib/utils";

const initial: AuthState = {};

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <div className="space-y-6">
      <div className="flex rounded-full bg-secondary p-1" role="group" aria-label="Auth mode">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            disabled={pending}
            aria-pressed={mode === m}
            className={cn(
              "flex-1 rounded-full py-2 text-sm font-semibold transition-colors disabled:opacity-70",
              mode === m
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {m === "login" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>

      <form action={formAction} className="flex flex-col gap-5" key={mode} aria-busy={pending}>
        <input type="hidden" name="next" value={next} />

        <fieldset
          disabled={pending}
          className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0 disabled:opacity-70"
        >
          <Field label="Email">
            <FieldInput
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "login-form-error" : undefined}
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
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "login-form-error" : undefined}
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
                aria-invalid={state.error ? true : undefined}
                aria-describedby={state.error ? "login-form-error" : undefined}
              />
            </Field>
          )}
        </fieldset>

        <FormError message={state.error} id="login-form-error" />

        <Button type="submit" disabled={pending} className="w-full">
          {pending
            ? mode === "login"
              ? "Signing in…"
              : "Creating…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </Button>
      </form>
    </div>
  );
}
