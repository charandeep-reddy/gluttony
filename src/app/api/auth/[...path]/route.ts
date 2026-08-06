import { auth } from "@/lib/neon-auth/server";

/**
 * Mounts Neon Auth's own API surface at /api/auth/*. Required by the browser
 * client (`src/lib/neon-auth/client.ts`), which talks same-origin here by
 * convention rather than needing the real Neon Auth base URL exposed
 * client-side. Server Actions (login/actions.ts) call `auth.signIn.email()`
 * etc. directly and never hit this route.
 */
export const { GET, POST } = auth.handler();
