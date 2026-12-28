import { expect, test } from "@playwright/test";

test("checks both services and refreshes", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByText("Online", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Local API" }),
  ).toContainText("Online");
});

test("mobile layout fits and theme control works", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/status");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});
