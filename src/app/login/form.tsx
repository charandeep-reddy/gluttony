"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { login, type AuthState } from "./actions";

const initial: AuthState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, initial);

  return (
    <form action={action} className="space-y-6">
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
          autoComplete="current-password"
          className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground"
          placeholder="••••••••"
        />
      </label>

      {state.error && (
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
