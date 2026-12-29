import type { Reports } from "../features/game/reports";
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

it("evaluates terminal FEN locally when worker startup is unavailable", async () => {
  const store = createMatch();
  store.getState().replace(new Game("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1"));
  const engine: Engine = {
    initialize: vi.fn(async () => {
      throw Error("offline");
    }),
    search: vi.fn(),
    cancel: vi.fn(),
  };
  connectAnalysis(store, engine);
  await Promise.resolve();
  expect(engine.initialize).not.toHaveBeenCalled();
  expect(store.getState().analysis.current?.score).toEqual({
    unit: "cp",
    value: 0,
  });
});

it("prioritizes live moves during import and completes the backlog exactly once", async () => {
  const store = createMatch();
  store.getState().replace(Game.fromPgn("1. e4 e5 2. Nf3 *"));
  const searched: number[] = [];
  const moves = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"];
  const stop = connectAnalysis(store, {
    initialize: async () => {},
    cancel: vi.fn(),
    search: async ({ moves: history }) => {
      const ply = history?.length ?? 0;
      searched.push(ply);
      if (ply === 3) store.getState().play({ from: "b8", to: "c6" });
      return reply(moves[ply]!);
    },
  });
  await vi.waitFor(() =>
    expect(store.getState().analysis.reports.size).toBe(4),
  );
  expect(searched).toEqual([3, 2, 4, 1, 0]);
  stop();
});

it("keeps published snapshots isolated during reverse import and reset", async () => {
  const store = createMatch();
  store.getState().replace(Game.fromPgn("1. e4 e5 2. Nf3 *"));
  const snapshots: Reports[] = [];
  const unsubscribe = store.subscribe(({ analysis }) =>
    snapshots.push(analysis.reports),
  );
  connectAnalysis(store, {
    initialize: async () => {},
    cancel: vi.fn(),
    search: async ({ moves }) =>
      reply(["e2e4", "e7e5", "g1f3", "b8c6"][moves?.length ?? 0]!),
  });
  await vi.waitFor(() => expect(snapshots).toHaveLength(3));
  unsubscribe();
  store.getState().replace(new Game());
  expect(snapshots.map((r) => r.size)).toEqual([1, 2, 3]);
  expect(snapshots[0]?.get(3)?.grade).toBe("Best");
  expect(snapshots[0]?.get(2)).toBeUndefined();
  expect(snapshots[1]?.get(1)).toBeUndefined();
  expect(snapshots[2]?.get(1)?.grade).toBe("Best");
  expect(store.getState().analysis.reports.size).toBe(0);
});
