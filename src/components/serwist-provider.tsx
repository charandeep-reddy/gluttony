"use client";

import { SerwistProvider as Provider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

export function SerwistProvider({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV !== "production") {
    return children;
  }

  return <Provider swUrl="/serwist/sw.js">{children}</Provider>;
}
