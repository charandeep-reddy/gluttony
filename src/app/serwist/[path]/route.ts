import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";
import { NextResponse } from "next/server";

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

const serwistRoute = createSerwistRoute({
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});

export const { dynamic, dynamicParams, revalidate, generateStaticParams } = serwistRoute;

/**
 * Kill-switch SW for development. A leftover production Serwist worker on
 * localhost will update to this script, clear caches, unregister, and reload
 * clients — breaking the Turbopack stale-cache reload loop.
 */
const DEV_SW_KILL_SWITCH = `/* gluttony-dev-sw-kill-switch */
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window" });
    await Promise.all(clients.map((client) => client.navigate(client.url)));
  })());
});
`;

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string }> },
) {
  if (process.env.NODE_ENV !== "production") {
    const { path } = await context.params;
    if (path === "sw.js") {
      return new NextResponse(DEV_SW_KILL_SWITCH, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Service-Worker-Allowed": "/",
          "Cache-Control": "no-store",
        },
      });
    }
  }

  return serwistRoute.GET(request, context);
}
