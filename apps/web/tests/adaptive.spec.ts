import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function start(page: Page) {
  await page.goto("/");
  await button(page, "Play computer").click();
  for (const name of ["Fixed", "Adaptive"])
    await expect(button(page, name)).toHaveCount(0);
  await expect(page.getByLabel("Time per move")).toHaveCount(0);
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
  await expect(dialog).toContainText(/Depth \d+ of \d+ · \d+ lines/);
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

  await button(page, "Start new game").click();
  await expect(page.locator(".difficulty")).toContainText("10.00");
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

test("adaptive play sends an 800 ms search to Stockfish and gets automatic API feedback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message: string) {
      if (typeof message === "string" && message.startsWith("go "))
        console.debug(message);
      send.call(this, message);
    };
  });
  const searches: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("go ")) searches.push(message.text());
  });
  await start(page);
  const feedback = page.waitForResponse("**/api/coaching");
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  const response = await feedback;
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    played: "e2e4",
    source: "local",
  });
  await expect(page.locator(".history h2 span")).toHaveText("2", {
    timeout: 15000,
  });
  expect(searches).toContainEqual(
    expect.stringMatching(/^go movetime 800 depth \d+$/),
  );
  await expect(page.locator(".coach p")).toContainText("Local");
});
