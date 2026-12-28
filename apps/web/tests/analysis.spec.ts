import { expect, test, type Page } from "@playwright/test";

async function importGame(page: Page, pgn: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByLabel("Paste PGN").fill(pgn);
  await page.getByRole("button", { name: "Load PGN" }).click();
}

test("Stockfish spots mate in one and shows a legal earlier alternative", async ({
  page,
}) => {
  await importGame(page, "1. f3 e5 2. g4 *");
  const bar = page.getByRole("img", { name: "White evaluation −M1" });
  await expect(bar).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Flip board" }).click();
  await expect(bar).toHaveAttribute("data-flipped", "true");
  await page.getByRole("button", { name: "g4 · Blunder", exact: true }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Mate score");
  await expect(modal).toContainText("Instead of g4");
  await expect(page.getByTestId("alternative-arrow")).toBeVisible();
  await page.getByLabel("Show alternative arrow").uncheck();
  await expect(page.getByTestId("alternative-arrow")).toHaveCount(0);
  await page.getByText("How grades work").click();
  await expect(modal.getByText(/Larger losses/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator('[data-square="d8"]').click();
  await page.locator('[data-square="h4"]').click();
  await expect(
    page.getByRole("img", { name: "White evaluation −Mate" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Qh4# · Best", exact: true }).click();
  await expect(modal).toContainText("Checkmate");
  await expect(modal).toContainText("terminal");
});
test("analysis failure leaves play available and retry analyzes all moves", async ({
  page,
}) => {
  await page.route("**/stockfish/*.js", (route) => route.abort(), { times: 1 });
  await importGame(page, "1. e4 *");
  const retry = page.getByRole("button", { name: /Retry analysis/ });
  await expect(retry).toBeVisible({ timeout: 15000 });
  await page.locator('[data-square="c7"]').click();
  await page.locator('[data-square="c5"]').click();
  await retry.click();
  await expect(page.locator(".notation")).toHaveCount(2, { timeout: 12000 });
  await expect(page.getByRole("table")).toContainText("c5");
});
test("narrow screen shows a verified fork from a custom starting position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await importGame(
    page,
    '[SetUp "1"]\n[FEN "3k3r/8/8/4N3/8/8/8/K7 w - - 0 1"]\n\n1. Nf7+ *',
  );
  await page.locator(".notation").click({ timeout: 12000 });
  await expect(page.getByRole("dialog")).toContainText("Knight fork");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
