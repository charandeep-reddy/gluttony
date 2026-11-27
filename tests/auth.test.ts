import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { authUsers } from "@/db/schema";
import { auth } from "@/lib/better-auth/server";
import { resolveAuthIdentity, resolveBearerIdentity } from "@/lib/better-auth/identity";

// Guards the Better Auth upgrade: the adapter must still map our auth_* tables,
// and both identity paths the proxy relies on (cookie session, JWT bearer) must work.
const email = `vitest-${randomUUID()}@example.test`;
const password = "correct horse battery";

afterAll(async () => {
  await db.delete(authUsers).where(eq(authUsers.email, email)); // cascades to sessions/accounts
});

describe("better-auth against our schema", () => {
  it("signs up, signs in, and resolves the session by cookie and by JWT bearer", async () => {
    await auth.api.signUpEmail({ body: { email, password, name: "Vitest" } });

    const res = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    expect(cookie).toContain("session_token");

    const viaCookie = await resolveAuthIdentity(new Headers({ cookie }));
    expect(viaCookie?.email).toBe(email);

    const { token } = await auth.api.getToken({ headers: new Headers({ cookie }) });
    const viaBearer = await resolveBearerIdentity(`Bearer ${token}`);
    expect(viaBearer?.id).toBe(viaCookie?.id);
  });

  it("rejects a wrong password and a garbage bearer token", async () => {
    await expect(auth.api.signInEmail({ body: { email, password: "nope-nope-nope" } })).rejects.toThrow();
    expect(await resolveBearerIdentity("Bearer not.a.jwt")).toBeNull();
  });
});
