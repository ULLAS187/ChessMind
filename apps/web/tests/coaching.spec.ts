import { test, expect } from "@playwright/test";

test("challenge hides the line until requested, including in move review", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByLabel("Challenge", { exact: true }).check();
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByLabel("Paste PGN").fill("1. f3 e5 2. g4 *");
  await page.getByRole("button", { name: "Load PGN" }).click();
  const coach = page.getByRole("region", { name: "Move coach" });
  await expect(coach.getByText("Reveal feedback")).toBeVisible({
    timeout: 15000,
  });
  await expect(coach).not.toContainText("Qh4");
  await expect(page.locator(".summary")).not.toContainText("Instead");
  await page.getByRole("button", { name: "g4 · Blunder", exact: true }).click();
  await expect(page.getByTestId("alternative-arrow")).toHaveCount(0);
  await page.getByText("Reveal alternative").click();
  await expect(page.getByTestId("alternative-arrow")).toBeVisible();
  await page.keyboard.press("Escape");
  await coach.getByText("Hint", { exact: true }).click();
  await expect(coach).toContainText("piece on d8");
  await coach.getByText("Reveal feedback").click();
  await expect(coach).toContainText("Qh4# gives checkmate");
  await page.getByLabel("Explanation level").selectOption("intermediate");
  await expect(coach).toContainText("escape squares");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  for (const square of ["d8", "h4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(coach.getByText("Reveal feedback")).toBeVisible();
  await expect(coach).not.toContainText("piece on d8");
});

test("slow coaching never blocks the next move or replaces newer feedback", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/coaching", async (route) => {
    const { played, alternative, reply } = route.request().postDataJSON();
    if (played !== "e2e4") return route.abort();
    await gate;
    await route.fulfill({
      json: {
        played,
        alternative,
        reply,
        source: "gemini",
        style: "guided",
        tip: "safety",
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("Share move facts with AI").check();
  const sent = page.waitForRequest("**/api/coaching");
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  expect((await sent).postDataJSON().played).toBe("e2e4");
  const next = page.waitForRequest("**/api/coaching");
  for (const square of ["e7", "e5"])
    await page.locator('[data-square="' + square + '"]').click();
  expect((await next).postDataJSON().played).toBe("e7e5");
  release();
  await expect(page.locator(".coach p")).toContainText("Local");
  await expect(page.locator(".summary")).toContainText("e5");
});

test("coaching stays local until enabled and accepts a matching provider plan", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/coaching", async (route) => {
    calls++;
    const { played, alternative, reply } = route.request().postDataJSON();
    await route.fulfill({
      json: {
        played,
        alternative,
        reply,
        source: "ollama",
        style: "direct",
        tip: "candidates",
      },
    });
  });
  await page.goto("/");
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  const text = page.locator(".coach p");
  await expect(text).toContainText("Local", { timeout: 12000 });
  expect(calls).toBe(0);
  await page.getByLabel("Share move facts with AI").check();
  await expect(text).toContainText("Ollama");
  await expect(text).toContainText("Try two moves");
  await page.getByLabel("Share move facts with AI").uncheck();
  await expect(text).toContainText("Local");
  expect(calls).toBe(1);
});

test("production proxy returns a local plan when no provider is configured", async ({
  request,
}) => {
  const data = {
    level: "beginner",
    grade: "Best",
    played: "e2e4",
    alternative: null,
    reply: "e7e5",
    played_motifs: [],
    alternative_motifs: [],
    reply_motifs: [],
    loss: 0,
    mate_against: false,
    low_confidence: false,
  };
  const result = await request.post("/api/coaching", { data });
  expect(result.status()).toBe(200);
  expect(await result.json()).toEqual({
    played: "e2e4",
    alternative: null,
    reply: "e7e5",
    style: "direct",
    tip: "replay",
    source: "local",
  });
  expect(
    (
      await request.post("/api/coaching", {
        data: { ...data, extra: "x".repeat(2048) },
      })
    ).status(),
  ).toBe(413);
});
