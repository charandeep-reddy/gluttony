import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/better-auth/server";

/**
 * Mounts Better Auth's own API surface at /api/auth/*. Used by the browser
 * client (`src/lib/better-auth/client.ts`) and by native clients fetching a JWT
 * (GET /api/auth/token) or the key set (GET /api/auth/jwks). Server Actions
 * (login/actions.ts) call `auth.api.*` directly and never hit this route.
 */
export const { GET, POST } = toNextJsHandler(auth);
