import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// ── A fake "browser": each guest is a cookie jar the mocked next/headers reads. ──
const req = { jar: new Map<string, string>(), headers: new Headers() };
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (req.jar.has(name) ? { name, value: req.jar.get(name)! } : undefined),
    set: (name: string, value: string) => void req.jar.set(name, value),
  }),
  headers: async () => req.headers,
}));

// Capture everything that would be pushed to the room.
const broadcasts: { code: string; payload: Record<string, unknown> }[] = [];
vi.mock("@/lib/realtime", () => ({
  sendVoteBroadcast: async (code: string, payload: Record<string, unknown>) => {
    broadcasts.push({ code, payload });
  },
}));

import { db } from "@/db/client";
import { castVoteCore } from "@/db/rooms";
import { pollOptions, pollRooms, pollVotes } from "@/db/schema";
import { getRoomBoard } from "@/db/room-board";
import { getGuestVoterKey, ownsRoom, requireRoomHost } from "@/lib/auth";
import { updateSession } from "@/lib/better-auth/middleware";
import {
  GUEST_COOKIE,
  GUEST_HEADER,
  mintGuestToken,
  readGuestToken,
  voterAlias,
} from "@/lib/guest-session";
import { eq, inArray } from "drizzle-orm";

type Browser = Map<string, string>;
const newBrowser = (): Browser => new Map([[GUEST_COOKIE, mintGuestToken()]]);
const guestIdOf = (b: Browser) => readGuestToken(b.get(GUEST_COOKIE))!;

let roomId: number;
let code: string;
let optA: number;
let optB: number;
const hostBrowser = newBrowser();
let ipCounter = 0;

/** Cast a vote as whoever owns `browser`. Fresh IP each call so the limiter never interferes. */
async function vote(browser: Browser, optionId: number, clear = false) {
  req.jar = browser;
  req.headers = new Headers();
  return castVoteCore({ roomId, optionId, clear, ip: `10.0.0.${++ipCounter}` });
}

async function rows() {
  return db
    .select({ voterKey: pollVotes.voterKey, optionId: pollVotes.optionId })
    .from(pollVotes)
    .where(inArray(pollVotes.optionId, [optA, optB]));
}

beforeAll(async () => {
  code = randomUUID().replace(/-/g, "").slice(0, 8);
  const [room] = await db
    .insert(pollRooms)
    .values({ code, title: "vitest room", hostGuestKey: guestIdOf(hostBrowser) })
    .returning();
  roomId = room!.id;
  const opts = await db
    .insert(pollOptions)
    .values([
      { roomId, label: "A", sortOrder: 0 },
      { roomId, label: "B", sortOrder: 1 },
    ])
    .returning();
  optA = opts[0]!.id;
  optB = opts[1]!.id;
});

afterAll(async () => {
  await db.delete(pollRooms).where(eq(pollRooms.id, roomId)); // cascades to options/votes
});

beforeEach(async () => {
  broadcasts.length = 0;
  await db.delete(pollVotes).where(inArray(pollVotes.optionId, [optA, optB]));
});

describe("guest voting: each guest can change only their own vote", () => {
  it("keeps two guests' votes independent, and clearing affects only the caller", async () => {
    const alice = newBrowser();
    const bob = newBrowser();

    expect((await vote(alice, optA)).ok).toBe(true);
    expect((await vote(bob, optB)).ok).toBe(true);
    expect(await rows()).toHaveLength(2);

    // Bob changes his mind — Alice must not move.
    await vote(bob, optA);
    const afterBob = await rows();
    expect(afterBob.find((r) => r.voterKey === guestIdOf(alice))?.optionId).toBe(optA);
    expect(afterBob.find((r) => r.voterKey === guestIdOf(bob))?.optionId).toBe(optA);

    // Bob clears — Alice's vote survives.
    await vote(bob, 0, true);
    const afterClear = await rows();
    expect(afterClear).toEqual([{ voterKey: guestIdOf(alice), optionId: optA }]);
  });

  it("cannot be hijacked by presenting another guest's raw id or a forged token", async () => {
    const alice = newBrowser();
    await vote(alice, optA);
    const aliceId = guestIdOf(alice);

    const forgeries = [
      aliceId, // the bare credential, as the old API accepted it
      `${aliceId}.not-a-real-signature`,
      `${aliceId}.${mintGuestToken().split(".")[1]}`, // a valid signature from a different token
      `x.${mintGuestToken().split(".")[1]}`,
    ];
    for (const forged of forgeries) {
      expect(readGuestToken(forged)).toBeNull();
      const mallory: Browser = new Map([[GUEST_COOKIE, forged]]);
      const res = await vote(mallory, optB);
      expect(res.ok).toBe(true);
      // Mallory got a brand-new identity — never Alice's.
      expect(guestIdOf(mallory)).not.toBe(aliceId);
    }

    const all = await rows();
    expect(all.filter((r) => r.voterKey === aliceId)).toEqual([{ voterKey: aliceId, optionId: optA }]);
    expect(all.filter((r) => r.optionId === optB)).toHaveLength(forgeries.length);

    // And a clear from a forged session can't remove Alice's vote.
    await vote(new Map([[GUEST_COOKIE, aliceId]]), 0, true);
    expect((await rows()).some((r) => r.voterKey === aliceId)).toBe(true);
  });

  it("never puts a guest's credential in a room update", async () => {
    const alice = newBrowser();
    const res = await vote(alice, optA);
    const aliceId = guestIdOf(alice);

    expect(broadcasts).toHaveLength(1);
    const { payload } = broadcasts[0]!;
    expect(payload.voterId).toBe(voterAlias(aliceId, roomId));
    expect(res.voterId).toBe(payload.voterId);
    expect(JSON.stringify([payload, res])).not.toContain(aliceId);
    expect(payload).not.toHaveProperty("voterKey");
    // Aliases are per room: not linkable across rooms.
    expect(voterAlias(aliceId, roomId)).not.toBe(voterAlias(aliceId, roomId + 1));
  });
});

describe("guest-hosted rooms", () => {
  it("only the signed session of the host owns the room", async () => {
    const [room] = await db.select().from(pollRooms).where(eq(pollRooms.id, roomId));

    req.jar = hostBrowser;
    req.headers = new Headers();
    expect(ownsRoom(room!, await requireRoomHost())).toBe(true);

    // Someone who learned the host's raw id cannot claim the room with it.
    req.jar = new Map([[GUEST_COOKIE, guestIdOf(hostBrowser)]]);
    expect(await getGuestVoterKey()).toBeNull();
    expect(ownsRoom(room!, await requireRoomHost())).toBe(false);
  });

  it("the room board read never reaches clients except via aliases (raw rows stay server-side)", async () => {
    // getRoomBoard returns raw rows → it must live outside any "use server" module.
    const fs = await import("node:fs");
    const src = fs.readFileSync(new URL("../src/db/room-board.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/^["']use server["']/m);
    const board = await getRoomBoard(code);
    expect(board?.room.hostGuestKey).toBeTruthy(); // proves it is the raw row — hence the rule above
  });
});

describe("proxy-minted guest session", () => {
  it("issues a signed HttpOnly cookie on /rooms and ignores a spoofed hand-off header", async () => {
    const res = await updateSession(
      new NextRequest("http://localhost:3200/rooms/abcd1234", {
        headers: { [GUEST_HEADER]: `${randomUUID()}.forged` },
      }),
    );
    const setCookie = res.headers.get("set-cookie") ?? "";
    const token = setCookie.match(new RegExp(`${GUEST_COOKIE}=([^;]+)`))?.[1];
    expect(token).toBeTruthy();
    expect(readGuestToken(decodeURIComponent(token!))).not.toBeNull();
    expect(setCookie.toLowerCase()).toContain("httponly");
    // Forwarded to the render = the minted token, not the spoofed one.
    const forwarded = res.headers.get(`x-middleware-request-${GUEST_HEADER}`);
    expect(forwarded && readGuestToken(forwarded)).not.toBeNull();
  });

  it("reuses a valid existing session instead of minting another", async () => {
    const token = mintGuestToken();
    const res = await updateSession(
      new NextRequest("http://localhost:3200/rooms/abcd1234", {
        headers: { cookie: `${GUEST_COOKIE}=${token}` },
      }),
    );
    expect(res.headers.get("set-cookie") ?? "").not.toContain(`${GUEST_COOKIE}=`);
  });
});
