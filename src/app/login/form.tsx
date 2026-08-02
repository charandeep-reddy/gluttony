"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { login, signup, type AuthState } from "./actions";

const initial: AuthState = {};

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={
            mode === "login"
              ? "stamp border-foreground bg-foreground text-background"
              : "stamp"
          }
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={
            mode === "signup"
              ? "stamp border-foreground bg-foreground text-background"
              : "stamp"
          }
        >
          Sign up
        </button>
      </div>

      <form action={formAction} className="space-y-6" key={mode}>
        <input type="hidden" name="next" value={next} />

        <label className="block space-y-2">
          <span className="meta">Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground"
            placeholder="you@example.com"
          />
        </label>

        <label className="block space-y-2">
          <span className="meta">Password</span>
          <input
            type="password"
            name="password"
            required
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={6}
            className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground"
            placeholder="••••••••"
          />
        </label>

        {mode === "signup" && (
          <label className="block space-y-2">
            <span className="meta">Confirm password</span>
            <input
              type="password"
              name="confirmPassword"
              required
              autoComplete="new-password"
              minLength={6}
              className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground"
              placeholder="••••••••"
            />
          </label>
        )}

        {state.error && (
          <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.error}
          </p>
        )}

        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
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
