import { expect, test, type Page } from "@playwright/test";

const click = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

async function play(
  page: Page,
  opening: string,
  move: string[],
  plies: number,
) {
  await page.goto("/");
  await click(page, "Play computer");
  await click(page, "Start new game");
  await click(page, "Import");
  await page.getByLabel("Paste PGN").fill(opening);
  await click(page, "Load PGN");
  for (const square of move)
    await page.locator(`[data-square="${square}"]`).click();
  await expect(page.locator(".notation")).toHaveCount(plies, {
    timeout: 45000,
  });
  await expect(page.locator(".coach p")).toContainText("Local");
}

async function capture(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: `../../docs/images/${name}.png`,
    animations: "disabled",
    fullPage: true,
  });
}

test("adaptive game after castling", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await play(
    page,
    "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 *",
    ["f1", "e1"],
    12,
  );
  await capture(page, "game");
});

test("review a missed threat", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await play(page, "1. f3 e5 *", ["g2", "g4"], 4);
  await expect(page.getByRole("table")).toContainText("Qh4#");
  await click(page, "g4 · Blunder");
  await expect(page.getByTestId("alternative-arrow")).toBeVisible();
  await capture(page, "analysis");
  await click(page, "Close");
  await click(page, "Profile");
  await click(page, "Save game");
  await expect(page.getByRole("dialog")).toContainText("Game saved.");
  const review = await page.context().newPage();
  await review.emulateMedia({ colorScheme: "dark" });
  await review.goto("/dashboard");
  await review.getByRole("button", { name: /White · Balanced/ }).click();
  await review.getByLabel("Last position").click();
  await expect(review.locator(".notes")).toContainText("Qh4#");
  await capture(review, "review");
});
