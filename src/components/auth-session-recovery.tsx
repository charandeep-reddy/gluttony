"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

const AUTH_STORAGE_KEY = /^(sb-.*-auth-token|supabase\.auth\.token)/i;

function hasAuthCookie(): boolean {
  try {
    return document.cookie.includes("-auth-token");
  } catch {
    return false;
  }
}

function listAuthStorageKeys(store: Storage): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key && AUTH_STORAGE_KEY.test(key)) keys.push(key);
    }
  } catch {
    /* private mode */
  }
  return keys;
}

function clearLegacyAuthStorage() {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of listAuthStorageKeys(store)) {
      try {
        store.removeItem(key);
      } catch {
        /* ignore */
      }
    }
  }
}

/**
 * Keeps cookie + localStorage auth in sync after middleware wipes a stale
 * session. Intentionally does NOT call getUser()/getClaims() — that would race
 * middleware refresh and can recreate the corrupt-token loop.
 */
export function AuthSessionRecovery() {
  useEffect(() => {
    const hasLocal =
      listAuthStorageKeys(localStorage).length > 0 ||
      listAuthStorageKeys(sessionStorage).length > 0;

    // Middleware already cleared cookies; leftover local tokens would re-seed
    // a bad session on the next createBrowserClient() call.
    if (hasLocal && !hasAuthCookie()) {
      clearLegacyAuthStorage();
      void createClient()
        .auth.signOut({ scope: "local" })
        .catch(() => {});
    }
  }, []);

  return null;
}
