"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { claimUsername, type AuthState } from "@/app/login/actions";

const initial: AuthState = {};

export function UsernameForm() {
  const [state, action, pending] = useActionState(claimUsername, initial);

  return (
    <form action={action} className="space-y-6">
      <label className="block space-y-2">
        <span className="meta">Username</span>
        <input
          name="username"
          required
          minLength={3}
          maxLength={20}
          pattern="[a-z0-9_]{3,20}"
          className="w-full border-b-2 border-foreground bg-transparent py-2 font-mono text-base outline-none lowercase placeholder:text-muted-foreground"
          placeholder="hungry_charan"
        />
      </label>
      <label className="block space-y-2">
        <span className="meta">Display name</span>
        <input
          name="displayName"
          maxLength={40}
          className="w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground"
          placeholder="How you show up in rooms"
        />
      </label>
      {state.error && (
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
