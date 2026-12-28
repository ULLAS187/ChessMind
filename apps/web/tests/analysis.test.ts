import { expect, it, vi } from "vitest";
import { Game } from "@chessmind/chess-core";
import type { Engine, SearchResult } from "@chessmind/engine";
import { connectAnalysis } from "../features/game/analysis";
import { createMatch } from "../features/game/store";

function reply(move: string): SearchResult {
  return {
    bestMove: move,
    variations: [
      { rank: 1, depth: 12, score: { unit: "cp", value: 25 }, moves: [move] },
    ],
  };
}
it("does not commit a stale position after reset", async () => {
  const store = createMatch();
  let complete!: (r: SearchResult) => void;
  const result = new Promise<SearchResult>((resolve) => {
    complete = resolve;
  });
  const engine: Engine = {
    initialize: async () => {},
    search: vi.fn(() => result),
    cancel: vi.fn(),
  };
  connectAnalysis(store, engine);
  store.getState().play({ from: "e2", to: "e4" });
  await Promise.resolve();
  expect(engine.search).toHaveBeenCalledOnce();
  store.getState().replace(new Game());
  complete(reply("e7e5"));
  await Promise.resolve();
  expect(engine.cancel).toHaveBeenCalledOnce();
  expect(store.getState().analysis.current).toBeUndefined();
  expect(store.getState().analysis.reports.size).toBe(0);
});
it("catches up after rapid moves using one full-strength search per distinct ply", async () => {
  const store = createMatch();
  const search = vi.fn<Engine["search"]>(async ({ moves }) =>
    reply(["e2e4", "e7e5", "g1f3", "b8c6"][moves?.length ?? 0]!),
  );
  const unsubscribe = connectAnalysis(store, {
    initialize: async () => {},
    search,
    cancel: vi.fn(),
  });
  store.getState().play({ from: "e2", to: "e4" });
  await Promise.resolve();
  store.getState().play({ from: "e7", to: "e5" });
  store.getState().play({ from: "g1", to: "f3" });
  await vi.waitFor(() =>
    expect(store.getState().analysis.reports.size).toBe(3),
  );
  expect(search).toHaveBeenCalledTimes(4);
  expect(search).toHaveBeenCalledWith(
    expect.objectContaining({ skill: 20, moves: ["e2e4", "e7e5", "g1f3"] }),
  );
  expect(store.getState().analysis.current?.score).toEqual({
    unit: "cp",
    value: -25,
  });
  expect(store.getState().analysis.reports.get(3)?.grade).toBe("Best");
  unsubscribe();
});
