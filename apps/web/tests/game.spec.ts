import { test, expect, type Page } from "@playwright/test";
const cell = (page: Page, square: string) =>
  page.locator('[data-square="' + square + '"]');
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function play(page: Page, line: string) {
  for (const square of line.split(" ")) await cell(page, square).click();
}
async function load(page: Page, format: "FEN" | "PGN", text: string) {
  await button(page, "Import").click();
  await button(page, format).click();
  await page.getByLabel("Paste " + format).fill(text);
  await button(page, "Load " + format).click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-square]")).toHaveCount(64);
});
test("click, illegal move, drag, history, orientation and keyboard", async ({
  page,
}) => {
  await play(page, "e2");
  await expect(cell(page, "e4")).toHaveAccessibleName(/legal destination/);
  await play(page, "e5");
  await expect(cell(page, "e2")).toHaveAccessibleName("e2 White pawn");
  await play(page, "e2 e4");
  await expect(page.locator(".previous")).toHaveCount(2);
  await cell(page, "c7").dragTo(cell(page, "c5"));
  await expect(page.getByRole("table")).toContainText("c5");
  await button(page, "Flip board").click();
  await expect(page.locator(".cell").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await cell(page, "g1").press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(cell(page, "g2")).toBeFocused();
  await cell(page, "f3").press("Enter");
  await expect(page.getByRole("table")).toContainText("Nf3");
});
test("mate locks board, reset clears selection and repeated games end cleanly", async ({
  page,
}) => {
  await play(page, "f2 f3 e7 e5 g2 g4 d8 h4");
  await expect(page.getByText(/Black wins · Checkmate/)).toBeVisible();
  await expect(cell(page, "e1")).toBeDisabled();
  for (const [action, confirmation, result] of [
    ["Resign", "Confirm resignation", "Black wins · Resignation"],
    ["Draw", "Both agree to draw", "Draw by agreement"],
  ] as const) {
    await button(page, "New game").click();
    await button(page, "Start new game").click();
    await expect(page.getByText("No moves yet")).toBeVisible();
    await button(page, action).click();
    await button(page, confirmation).click();
    await expect(page.locator(".notice")).toContainText(result);
  }
});
test("invalid input preserves game, PGN download and reimport preserve moves", async ({
  page,
}) => {
  await play(page, "d2 d4");
  await load(page, "FEN", "bad");
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cell(page, "d4")).toHaveAccessibleName("d4 White pawn");
  await button(page, "Export PGN").click();
  const pgn = await page.getByRole("textbox").inputValue();
  expect(pgn).toContain("1. d4");
  const download = page.waitForEvent("download");
  await page.getByText("Download PGN").click();
  expect((await download).suggestedFilename()).toBe("chessmind.pgn");
  await button(page, "Close").click();
  await play(page, "e7 e5");
  await load(page, "PGN", pgn);
  await expect(cell(page, "e7")).toHaveAccessibleName("e7 Black pawn");
  await expect(page.getByRole("table")).toContainText("d4");
});
test.describe("touch", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 700 } });
  test("small screen, custom FEN, promotion and draw", async ({ page }) => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await load(page, "FEN", "7k/P7/8/8/8/8/8/7K w - - 0 1");
    await cell(page, "a7").tap();
    await cell(page, "a8").tap();
    await button(page, "knight").tap();
    await expect(cell(page, "a8")).toHaveAccessibleName("a8 White knight");
    await expect(page.locator(".notice")).toContainText(
      "Insufficient material",
    );
  });
});

test("claim draw on an intended move, then clear the finished position", async ({
  page,
}) => {
  await load(page, "PGN", "1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 *");
  await button(page, "Draw").click();
  await button(page, "Claim draw · Threefold repetition with Ng8").click();
  await expect(page.locator(".notice")).toContainText("1/2-1/2");
  await button(page, "New game").click();
  await button(page, "Start new game").click();
  await expect(cell(page, "e2")).toBeEnabled();
});
