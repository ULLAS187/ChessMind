import { expect, test } from "@playwright/test";
import { archive } from "./archive";

test("review, replay and retry a private training position on mobile", async ({
  page,
}) => {
  const data = archive();
  await page.route("**/api/profile", (route) => route.fulfill({ json: data }));
  await page.goto("/dashboard");
  await expect(page.getByText("75%", { exact: true })).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(page.getByText(/candidate moves/)).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: /White · Local/ }).click();
  await click("Next position");
  await expect(page.locator(".notes")).toContainText("f3");
  await click("Last position");
  await expect(page.locator(".notes")).toContainText("Qh4#");
  await click("Previous position");
  await click("Practice this move");
  await expect(page.locator(".notes")).not.toContainText("e4");
  for (const square of ["g2", "g4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.getByRole("status")).toContainText("is legal");
  await click("Try again");
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.getByRole("status")).toContainText("Matched");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await click("Review original move");
  await click("First position");
  await click("2. g4");
  await expect(page.locator(".notes")).toContainText("Blunder");
  await click("Dashboard");
  await page.getByRole("button", { name: /Retry/ }).click();
  await click("Show solution");
  await expect(page.locator(".notes")).toContainText("preferred e4");
});
test("unavailable profile, empty archive and illegal moves recover safely", async ({
  page,
}) => {
  const data = archive();
  await page.route("**/api/profile", (route) => route.fulfill({ json: data }));
  await page.route("**/api/profile", (route) => route.abort(), { times: 1 });
  await page.goto("/dashboard");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  data.games[0]!.game.moves[0]!.uci = "e2e8";
  await page.getByRole("button", { name: "Refresh" }).click();
  await page.getByRole("button", { name: /White · Local/ }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "failed legal replay",
  );
  data.games = [];
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("Save your first game")).toBeVisible();
});

test("training accepts the exact promotion and preserves the saved move", async ({
  page,
}) => {
  const data = archive();
  const game = data.games[0]!.game;
  game.starting_fen = "7k/P7/8/8/8/8/8/7K w - - 0 1";
  game.imported = 0;
  game.result = "1/2-1/2";
  game.reason = "Insufficient material";
  const move = game.moves[2]!;
  game.moves = [
    {
      ...move,
      san: "a8=N",
      uci: "a7a8n",
      phase: "endgame",
      analysis: { ...move.analysis, alternative: "a7a8q" },
    },
  ];
  await page.route("**/api/profile", (route) => route.fulfill({ json: data }));
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Retry/ }).click();
  for (const square of ["a7", "a8"])
    await page.locator('[data-square="' + square + '"]').click();
  await page.getByRole("button", { name: "queen", exact: true }).click();
  await expect(page.locator(".notes")).toContainText(
    "Matched the saved line with a8=Q+",
  );
  await page.getByText("Review original move").click();
  await expect(page.locator(".notes h2")).toContainText("a8=N");
});
