import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

/** A separate browser profile = a separate guest. */
async function guest(browser: Browser) {
  const context = await browser.newContext();
  return { context, page: await context.newPage() };
}

const option = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(name) });

/** What the *server* says this guest has picked — the UI is optimistic, so wait on this, not on the button. */
const serverSees = (g: { context: BrowserContext }, code: string, label: string) => async () => {
  const board = await (await g.context.request.get(`/api/rooms/${code}`)).json();
  return board.options.find((o: { label: string }) => o.label === label)?.selected === true;
};

test("host creates a plan, guests vote, result opens directions", async ({ browser }) => {
  // ── Host (guest, no account) creates a plan from two directory places ──
  const host = await guest(browser);
  await host.page.goto("/rooms/new");
  await host.page.getByPlaceholder("Friday dinner").fill("Smoke test dinner");
  await host.page.getByRole("button", { name: "Add places from the directory" }).click();
  await host.page.getByRole("button", { name: /Smoke Cafe/ }).click();
  await host.page.getByRole("button", { name: /Smoke Diner/ }).click();
  await host.page.getByRole("button", { name: "Create plan" }).click();
  await host.page.waitForURL(/\/rooms\/[a-z0-9]{8}$/);
  const planUrl = host.page.url();
  const code = planUrl.split("/").pop()!;

  // The server issued the host a signed session; its id must not be in the page.
  const cookie = (await host.context.cookies()).find((c) => c.name === "poll_voter");
  expect(cookie, "server-issued guest session").toBeTruthy();
  expect(cookie!.httpOnly).toBe(true);
  const hostId = cookie!.value.split(".")[0]!;

  // ── Host votes, then two more guests open the shared link and vote ──
  await option(host.page, "Smoke Cafe").click();
  await expect(option(host.page, "Smoke Cafe")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(serverSees(host, code, "Smoke Cafe")).toBe(true);

  const bob = await guest(browser);
  await bob.page.goto(planUrl);
  await option(bob.page, "Smoke Cafe").click();
  await expect(option(bob.page, "Smoke Cafe")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(serverSees(bob, code, "Smoke Cafe")).toBe(true);

  const carol = await guest(browser);
  await carol.page.goto(planUrl);
  await option(carol.page, "Smoke Diner").click();
  await expect(option(carol.page, "Smoke Diner")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(serverSees(carol, code, "Smoke Diner")).toBe(true);

  // ── Regression: a guest who somehow learned the host's id still can't touch the host's vote ──
  const attack = await carol.context.request.post(`/api/rooms/${code}/vote`, {
    data: { optionId: 0, clear: true, voterKey: hostId, voterId: hostId },
  });
  expect(attack.status()).toBe(200); // handled as *Carol's* request: the body's ids are ignored

  // ── Nothing credential-like in what other guests are served ──
  const html = await (await bob.context.request.get(planUrl)).text();
  expect(html).not.toContain(hostId);
  const board = await (await bob.context.request.get(`/api/rooms/${code}`)).text();
  expect(board).not.toContain(hostId);

  // The "attack" cleared only Carol's own vote; the host's and Bob's survive a reload.
  await expect.poll(serverSees(carol, code, "Smoke Diner")).toBe(false);
  await host.page.reload();
  await expect(option(host.page, "Smoke Cafe")).toHaveAttribute("aria-pressed", "true");
  await bob.page.reload();
  await expect(option(bob.page, "Smoke Cafe")).toHaveAttribute("aria-pressed", "true");

  // A non-host can't close the plan; the host can.
  await expect(bob.page.getByRole("button", { name: "Close voting" })).toHaveCount(0);
  await host.page.getByRole("button", { name: "Close voting" }).click();

  // ── Result: winner is Smoke Cafe (2 votes) and Directions opens its Maps link ──
  await expect(host.page.getByText("Directions")).toBeVisible();
  await host.context.route("https://maps.example.test/**", (r) =>
    r.fulfill({ status: 200, contentType: "text/html", body: "maps" }),
  );
  const [popup] = await Promise.all([
    host.context.waitForEvent("page"),
    host.page.getByRole("link", { name: "Directions" }).click(),
  ]);
  expect(popup.url()).toBe("https://maps.example.test/smoke-cafe");

  await Promise.all([host, bob, carol].map((g) => g.context.close()));
});
