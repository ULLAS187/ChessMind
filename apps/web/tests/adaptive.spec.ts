import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function start(page: Page) {
  await page.goto("/");
  await button(page, "Play computer").click();
  await expect(button(page, "Fixed")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Adaptive").click();
  await button(page, "Start new game").click();
}
test("adaptive history shows live analysis and search settings on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await start(page);
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.locator(".history h2 span")).toHaveText("2", {
    timeout: 15000,
  });
  await expect(page.locator(".difficulty-log li")).toHaveCount(0);
  await page.locator(".difficulty").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("li")).toHaveCount(2, { timeout: 12000 });
  await expect(dialog).toContainText(/Depth \d+ of \d+ · 500 ms limit/);
  await expect(dialog).toContainText(/Quality \d+% · Confidence \d+%/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".difficulty-log li")).toHaveCount(0);
  await page.locator(".difficulty").click();
  await expect(dialog.locator("li")).toHaveCount(2);
  await expect(dialog.locator("li").last()).toContainText("1. e4");
  await button(page, "Close").click();
  await button(page, "New game").click();
  await button(page, "Fixed").click();
  await button(page, "Start new game").click();
  await expect(page.locator(".difficulty")).toHaveCount(0);
  await expect(page.locator(".history h2 span")).toHaveText("0");
});

test("adaptive reply takes forced mate and excludes imported moves from the estimate", async ({
  page,
}) => {
  await start(page);
  await button(page, "Import").click();
  await page.getByLabel("Paste PGN").fill("1. f3 e5 *");
  await button(page, "Load PGN").click();
  for (const square of ["g2", "g4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.getByRole("table")).toContainText("Qh4#", {
    timeout: 15000,
  });
  await page.locator(".difficulty").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Preserved forced mate.");
  await expect(dialog).toContainText("Target lowered.", { timeout: 12000 });
  await expect(dialog.locator("li")).toHaveCount(2);
});
