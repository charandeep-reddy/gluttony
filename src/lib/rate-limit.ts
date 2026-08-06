/**
 * In-memory fixed-window rate limiter. Good enough for a single pm2 process
 * (see CLAUDE.md deploy notes) — if this ever runs as multiple instances
 * (pm2 cluster mode, multiple VPS), each instance tracks its own counters and
 * the effective limit multiplies by instance count. Swap for a shared store
 * (Redis/Upstash) if that changes.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// Periodic sweep so long-lived rooms/IPs don't leak memory forever.
const SWEEP_MS = 5 * 60_000;
if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, SWEEP_MS);
  timer.unref?.();
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

/** Fixed-window limiter: `limit` requests per `windowMs`, keyed by caller-provided string. */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

/**
 * Best-effort client IP from reverse-proxy headers (Caddy sets X-Forwarded-For).
 * Falls back to "unknown" — in that case all such callers share one bucket,
 * which only matters in local dev (no proxy in front) or if Caddy's forwarding
 * header is ever removed.
 */
export function getClientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  const xri = headers.get("x-real-ip");
  if (xri) return xri.trim();
  return "unknown";
}
