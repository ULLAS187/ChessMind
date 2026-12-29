import { test, expect } from "@playwright/test";
for (const offline of [false, true])
  test(
    "opening model with " + (offline ? "unavailable backend" : "local API"),
    async ({ page }) => {
      test.setTimeout(60000);
      // Script only the playing opponent. Analysis and feature extraction use real Stockfish.
      await page.addInitScript(() => {
        const replies =
          "e7e5 b8c6 a7a6 g8f6 f8e7 b7b5 d7d6 e8g8 c6b8 b8d7".split(" ");
        const original = Worker.prototype.postMessage;
        const playing = new WeakSet<Worker>();
        Worker.prototype.postMessage = function (message: string) {
          if (message === "setoption name MultiPV value 4") playing.add(this);
          if (
            playing.has(this) &&
            message.startsWith("go ") &&
            replies.length
          ) {
            const move = replies.shift();
            this.dispatchEvent(
              new MessageEvent("message", {
                data:
                  "info depth 10 score cp 20 pv " + move + "\nbestmove " + move,
              }),
            );
          } else original.call(this, message);
        };
      });
      if (offline)
        await page.route("**/api/inference", (route) => route.abort());
      await page.goto("/");
      await page.getByText("Play computer", { exact: true }).click();
      await page.getByText("Adaptive", { exact: true }).click();
      await page.getByLabel(/ML assistance/).check();
      await page.getByLabel(/Long-term/).fill("1700");
      await page.getByText("Start new game").click();
      const sent = page.waitForRequest("**/api/inference");
      for (const uci of "e2e4 g1f3 f1b5 b5a4 e1g1 f1e1 a4b3 c2c3 h2h3 d2d4".split(
        " ",
      )) {
        for (const square of [uci.slice(0, 2), uci.slice(2)])
          await page.locator('[data-square="' + square + '"]').click();
      }
      const body = (await sent).postDataJSON();
      expect(body.features).toMatchObject({
        mean_loss: 3.2,
        best_rate: 0.2,
        mean_choices: 26.7,
        development: 2,
        castled: 1,
      });
      expect(body.features.loss_sd).toBeCloseTo(7.166589, 5);
      await page.locator(".difficulty").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(
        offline ? "Estimate unavailable" : "linear-v1-d8f20d616113",
        { timeout: 8000 },
      );
      await page.keyboard.press("Escape");
      for (const square of ["b1", "d2"])
        await page.locator('[data-square="' + square + '"]').click();
      await expect(page.locator(".history h2 span")).toHaveText("22", {
        timeout: 10000,
      });
      await page.locator(".difficulty").click();
      if (!offline)
        await expect(dialog).toContainText(
          "confidence-weighted opening estimate",
        );
    },
  );
