import { test, expect, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function start(page: Page, color: string) {
  await page.goto("/");
  await button(page, "Play computer").click();
  await button(page, color).click();
  await button(page, "Expert").click();
  await button(page, "Start new game").click();
}
test("real worker plays White then Black and respects orientation", async ({
  page,
}) => {
  await start(page, "Black");
  await expect(page.locator(".cell").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await expect(page.locator(".history h2 span")).toHaveText("1");
  await expect(page.getByRole("status")).toHaveText("Your turn");
  await button(page, "New game").click();
  await button(page, "White").click();
  await button(page, "Start new game").click();
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  await expect(page.locator(".history h2 span")).toHaveText("2");
  await expect(page.locator(".engine-status")).toHaveText("Your turn");
});
test("reset during search cancels worker and leaves local board responsive", async ({
  page,
}) => {
  // Keep the real worker searching until reset, independent of machine speed.
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message: string) {
      send.call(
        this,
        typeof message === "string" && message.startsWith("go ")
          ? "go infinite"
          : message,
      );
    };
  });
  await start(page, "Black");
  await expect(page.getByText("Stockfish is thinking…")).toBeVisible();
  await expect(page.locator(".cell").first()).toBeDisabled();
  await button(page, "Flip board").click();
  await expect(page.locator(".cell").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await button(page, "New game").click();
  await button(page, "Local").click();
  await button(page, "Start new game").click();
  await expect(page.getByText("No moves yet")).toBeVisible();
  await expect.poll(() => page.workers().length).toBe(0);
  await expect(page.locator(".cell").first()).toBeEnabled();
});
test("failed worker can retry without losing the position", async ({
  page,
}) => {
  await page.route("**/stockfish/*.js", (route) => route.abort(), { times: 1 });
  await start(page, "White");
  await expect(button(page, "Retry")).toBeVisible({ timeout: 15000 });
  await page.locator('[data-square="d2"]').click();
  await page.locator('[data-square="d4"]').click();
  await button(page, "Retry").click();
  await expect(page.locator(".history h2 span")).toHaveText("2");
  await expect(page.getByRole("table")).toContainText("d4");
});
test("random side on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await start(page, "Random");
  await expect(page.locator(".engine-status")).toHaveText("Your turn");
  const black =
    (await page.locator(".cell").first().getAttribute("data-square")) === "h1";
  await expect(page.locator(".arena>.player")).toContainText(
    black ? "You · Black" : "You · White",
  );
  await expect(page.locator(".history h2 span")).toHaveText(black ? "1" : "0");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("failed worker can switch to local play and keep the last move", async ({
  page,
}) => {
  await page.route("**/stockfish/*.js", (route) => route.abort());
  await start(page, "White");
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  await button(page, "Play locally").click({ timeout: 15000 });
  await expect(page.locator('[data-square="e7"]')).toBeEnabled();
  await expect(page.getByRole("table")).toContainText("e4");
});

test("warns before unloading a game with moves", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();
  const [warning] = await Promise.all([
    page.waitForEvent("dialog"),
    page.close({ runBeforeUnload: true }),
  ]);
  expect(warning.type()).toBe("beforeunload");
  await warning.dismiss();
  await expect(page.getByRole("table")).toContainText("e4");
});

test("Draw and Resign fill the same width as New game", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 1290]) {
    await page.setViewportSize({ width, height: 930 });
    const draw = await button(page, "Draw").boundingBox();
    const resign = await button(page, "Resign").boundingBox();
    const start = await button(page, "New game").boundingBox();
    expect(draw!.width).toBeCloseTo(resign!.width, 0);
    expect(draw!.x).toBe(start!.x);
    expect(resign!.x + resign!.width).toBeCloseTo(start!.x + start!.width, 0);
  }
});
