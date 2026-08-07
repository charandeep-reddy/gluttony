"use client";

import { createAuthClient } from "@neondatabase/auth/next";

/**
 * Browser session client — talks same-origin to /api/auth/* (mounted via
 * src/app/api/auth/[...all]/route.ts), which proxies to the real Neon Auth
 * backend server-side. Used only by the two session-recovery components;
 * everything else (sign in/up/out, castVote's guest/session resolution)
 * happens server-side.
 */
export const authClient = createAuthClient();
