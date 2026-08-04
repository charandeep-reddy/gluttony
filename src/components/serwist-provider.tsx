"use client";

import { useEffect } from "react";
import { SerwistProvider as Provider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

/**
 * In development, Serwist must not register — Turbopack assets change every
 * request and a leftover prod SW caching them causes infinite full reloads.
 * Also unregister any prior registration so localhost recovers without a
 * manual Application → Clear site data pass.
 */
function DevSerwistCleanup({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void (async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister()));

      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key.includes("serwist") || key.includes("workbox") || key.includes("precache"))
            .map((key) => caches.delete(key)),
        );
      }
    })().catch(() => {
      /* private mode / restricted SW access */
    });
  }, []);

  return children;
}

export function SerwistProvider({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV !== "production") {
    return <DevSerwistCleanup>{children}</DevSerwistCleanup>;
  }

  return <Provider swUrl="/serwist/sw.js">{children}</Provider>;
}
