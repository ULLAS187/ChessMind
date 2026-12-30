import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import { archive } from "./archive";

// axe can leave SVG tick labels and symbolic grades for manual review.
// Check their solid foreground and background colors separately.
async function checkContrast(page: Page, selector: string) {
  const ratios = await page.locator(selector).evaluateAll((nodes) => {
    function luminance(rgb: string) {
      const channels = rgb.match(/[0-9.]+/g)?.map(Number);
      if (!channels || channels.length !== 3)
        throw Error("Expected opaque RGB: " + rgb);
      return channels.reduce((sum, value, i) => {
        const v = value / 255;
        const linear = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        return sum + linear * [0.2126, 0.7152, 0.0722][i]!;
      }, 0);
    }
    return nodes.map((node) => {
      const style = getComputedStyle(node);
      const svg = node instanceof SVGElement;
      const fg = luminance(svg ? style.fill : style.color);
      const bg = luminance(
        svg
          ? getComputedStyle(node.closest(".trends")!).backgroundColor
          : style.backgroundColor,
      );
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    });
  });
  expect(ratios.length).toBeGreaterThan(0);
  console.log("Minimum contrast", selector, Math.min(...ratios));
  expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
}

async function audit(page: Page, label: string) {
  await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(async () => {
    const scan = await (
      window as unknown as Window & { axe: typeof axe }
    ).axe.run({
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    return {
      passes: scan.passes.length,
      incomplete: scan.incomplete.map((rule) => ({
        id: rule.id,
        targets: rule.nodes.slice(0, 5).map((n) => n.target),
      })),
      violations: scan.violations.map((rule) => ({
        id: rule.id,
        count: rule.nodes.length,
        example: rule.nodes[0]?.failureSummary,
        targets: rule.nodes.slice(0, 4).map((n) => n.target),
      })),
    };
  });
  console.log(label, JSON.stringify(result));
  expect.soft(result.violations, label).toEqual([]);
  expect
    .soft(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      label,
    )
    .toBe(true);
}

for (const [width, theme] of [
  [320, "dark"],
  [1280, "light"],
] as const) {
  test("accessibility and responsive layout " + theme, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Play computer" }).click();
    await audit(page, "setup-" + theme);
    await page.keyboard.press("Escape");
    await page.locator('[data-square="e2"]').press("Enter");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(page.locator(".notation")).toHaveCount(1, { timeout: 12000 });
    await audit(page, "game-" + theme);
    await checkContrast(page, ".grade");
    await page.route("**/api/profile", (route) =>
      route.fulfill({ json: archive() }),
    );
    await page.goto("/dashboard");
    await expect(page.locator(".recharts-surface").first()).toBeVisible();
    await audit(page, "dashboard-" + theme);
    await checkContrast(page, ".trend svg tspan");
    await page.getByRole("button", { name: /Retry/ }).click();
    await audit(page, "practice-" + theme);
  });
}

test("throttled gameplay recovers after a worker failure and offline coaching", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "CPU throttling uses Chromium DevTools",
  );
  test.setTimeout(60000);
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.route("**/api/coaching", (r) => r.abort());
  await page.route("**/stockfish/*.js", (r) => r.abort(), { times: 1 });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Play computer");
  await click("Start new game");
  await click("Retry");
  for (const square of ["e2", "e4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.locator(".history h2 span")).toHaveText("2", {
    timeout: 20000,
  });
  await expect(page.locator(".coach p")).toContainText("Local", {
    timeout: 15000,
  });
  await click("Resign");
  await click("Confirm resignation");
  await expect(page.locator(".notice")).toContainText("Black wins");
  await click("New game");
  await click("Start new game");
  await expect(page.locator(".history h2 span")).toHaveText("0");
  await expect(page.locator(".engine-status")).toHaveText("Your turn", {
    timeout: 15000,
  });
});
