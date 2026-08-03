"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const LIKELY_ROUTES = ["/places", "/pick", "/rooms"] as const;

/** Warm the primary nav destinations on the home screen. */
export function PrefetchLikelyRoutes() {
  const router = useRouter();

  useEffect(() => {
    for (const href of LIKELY_ROUTES) {
      router.prefetch(href);
    }
  }, [router]);

  return null;
}
