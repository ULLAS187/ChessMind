import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("save, retry, export and clear a local adaptive game", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  expect((await page.request.get("/api/profile")).status()).toBe(403);
  await click("Play computer");
  await click("Varied");

  await click("Start new game");
  await click("Import");
  await page.getByLabel("Paste PGN").fill("1. f3 e5 *");
  await click("Load PGN");
  for (const square of ["g2", "g4"])
    await page.locator('[data-square="' + square + '"]').click();
  await expect(page.getByRole("table")).toContainText("Qh4#", {
    timeout: 15000,
  });
  await click("Profile");
  const dialog = page.getByRole("dialog");
  await page.route("**/api/profile", (route) => route.abort(), { times: 1 });
  await click("Save game");
  await expect(dialog).toContainText("then retry");
  for (let i = 0; i < 2; i++) {
    const posted = page.waitForResponse("**/api/profile");
    await click("Save game");
    expect((await posted).status()).toBe(204);
    await expect(dialog).toContainText("Game saved.");
  }
  async function download() {
    const pending = page.waitForEvent("download");
    await click("Export profile JSON");
    return JSON.parse(await readFile(await (await pending).path(), "utf8"));
  }
  await click("Delete profile");
  await click("Cancel deletion");
  const data = await download();
  expect(data.profile.saved_games).toBe(1);
  expect(data.profile.overall.moves).toBeLessThanOrEqual(1);
  expect(data.profile.clock).toEqual({});
  const game = data.games[0].game;
  expect(game.mode).toBe("adaptive");
  expect(game.personality).toBe("Varied");
  expect(game.imported).toBe(2);
  expect(game.moves[2].analysis.grade).toBe("Blunder");
  expect(game.moves[2].adjustment.previous).toBe(10);
  expect(game.moves[3].reply.moveTimeMs).toBe(800);
  expect(game.moves[3].reply.reason).toContain("forced mate");
  const dashboard = await page.context().newPage();
  await dashboard.goto("/dashboard");
  await dashboard.getByRole("button", { name: /White · Varied/ }).click();
  await dashboard.getByLabel("Last position").click();
  await expect(dashboard.locator(".notes")).toContainText("Qh4#");
  await dashboard.close();
  await click("Delete profile");
  await click("Confirm deletion");
  await expect(dialog).toContainText("Saved profile deleted.");
  expect((await download()).games).toEqual([]);
  await click("Close");
  await click("New game");
  await click("Local");
  await click("Start new game");
  for (const square of ["e2", "e4", "e7", "e5"])
    await page.locator('[data-square="' + square + '"]').click();
  await click("Resign");
  await click("Confirm resignation");
  await click("Profile");
  await expect(
    dialog.getByRole("button", { name: "Save game" }),
  ).toBeDisabled();
  await click("I played Black");
  await click("Save game");
  await expect(dialog).toContainText("Game saved.");
  const local = await download();
  expect(local.games[0].game.player).toBe("b");
  expect(local.games[0].game.moves[1].phase).toBe("opening");
  expect(local.games[0].game.game_id).not.toBe(game.game_id);
  await click("Delete profile");
  await click("Confirm deletion");
  await expect(dialog).toContainText("Saved profile deleted.");
});
