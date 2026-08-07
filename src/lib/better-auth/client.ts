"use client";

import { createAuthClient } from "better-auth/react";

/**
 * Browser session client — talks same-origin to /api/auth/*, mounted via
 * src/app/api/auth/[...all]/route.ts. Used only by the session-recovery
 * component; everything else (sign in/up/out, castVote's guest/session
 * resolution) happens server-side.
 */
export const authClient = createAuthClient();
