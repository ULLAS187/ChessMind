import { it, expect, vi, afterEach } from "vitest";
import { Game } from "@chessmind/chess-core";
import type { Engine, SearchResult } from "@chessmind/engine";
import { connectAnalysis } from "../features/game/analysis";
import { connectComputer } from "../features/game/computer";
import { createMatch } from "../features/game/store";
import {
  applyReports,
  selectReply,
  gamePhase,
} from "../features/game/adaptive";

const options = {
  human: "w",
  adaptive: true,
  level: "Club",
  moveTimeMs: 200,
} as const;
function reply(move: string): SearchResult {
  return {
    bestMove: move,
    variations: [
      { moves: [move], rank: 1, score: { unit: "cp", value: 0 }, depth: 12 },
    ],
  };
}
function mock(search: Engine["search"]) {
  return { initialize: async () => {}, cancel: vi.fn(), search: vi.fn(search) };
}
afterEach(() => {
  vi.useRealTimers();
});

it.each([true, false])(
  "compares fixed bestmove and adaptive ranked lines (adaptive %s)",
  async (adaptive) => {
    const store = createMatch();
    store.getState().replace(new Game(), { ...options, human: "b", adaptive });
    const engine = mock(async () => ({ ...reply("e2e4"), bestMove: "d2d4" }));
    const stop = connectComputer(store, engine);
    await vi.waitFor(() =>
      expect(store.getState().position.history).toHaveLength(1),
    );
    const request = engine.search.mock.calls[0]![0];
    expect(request).toMatchObject(
      adaptive
        ? { depth: 13, skill: 20, multiPV: 4 }
        : { skill: 10, multiPV: 3 },
    );
    if (!adaptive) expect(request.depth).toBeUndefined();
    expect(store.getState().position.history[0]?.uci).toBe(
      adaptive ? "e2e4" : "d2d4",
    );
    expect(store.getState().session?.replies.length).toBe(
      adaptive ? 1 : undefined,
    );
    stop?.();
  },
);

it("falls back on slow analysis and cancels pending replies on reset", async () => {
  vi.useFakeTimers();
  const store = createMatch();
  store.getState().replace(new Game(), options);
  const engine = mock(async () => reply("e7e5"));
  connectComputer(store, engine);
  await Promise.resolve();
  store.getState().play({ from: "e2", to: "e4" });
  await vi.advanceTimersByTimeAsync(849);
  expect(engine.search).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(store.getState().session?.replies[0]).toMatchObject({
    waiting: true,
    target: 10,
    move: "e7e5",
  });
  store.getState().play({ from: "g1", to: "f3" });
  store.getState().replace(new Game());
  await vi.advanceTimersByTimeAsync(900);
  expect(engine.search).toHaveBeenCalledOnce();
  expect(store.getState().session?.pending).toEqual([]);
  expect(store.getState().session?.replies).toEqual([]);
});

it("ignores imported and computer moves and applies late reports once in playing order", async () => {
  const store = createMatch();
  store.getState().replace(Game.fromPgn("1. e4 e5 *"), options);
  store.getState().play({ from: "g1", to: "f3" });
  store.getState().play({ from: "b8", to: "c6" });
  store.getState().play({ from: "f1", to: "c4" });
  const pending = store.getState().session!;
  expect(pending.pending.map((x) => x.ply)).toEqual([3, 5]);
  const engine = mock(async ({ moves }) =>
    reply(
      ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"][moves?.length ?? 0]!,
    ),
  );
  const stop = connectAnalysis(store, engine);
  await vi.waitFor(() =>
    expect(store.getState().analysis.reports.size).toBe(5),
  );
  const { analysis, session } = store.getState();
  expect(
    applyReports(pending, {
      failed: false,
      reports: new Map([[5, analysis.reports.get(5)!]]),
    }),
  ).toBe(pending);
  expect(session?.changes.map((x) => x.ply)).toEqual([3, 5]);
  expect(session!.state.target).toBeGreaterThan(10);
  expect(applyReports(session, analysis)).toBe(session);
  stop();
});

it("filters illegal candidates including missing promotion pieces", () => {
  const store = createMatch();
  store.getState().replace(new Game("7k/P7/8/8/8/8/8/7K w - - 0 1"), {
    ...options,
    human: "b",
  });
  const { session, position } = store.getState();
  expect(() => selectReply(session!, position, reply("a7a8"), 200)).toThrow();
  expect(selectReply(session!, position, reply("a7a8q"), 200).move).toBe(
    "a7a8q",
  );
});

it("keeps playing when analysis fails and counts the missed report once on retry", async () => {
  const store = createMatch();
  store.getState().replace(new Game(), options);
  const computer = mock(async () => reply("e7e5"));
  const stop = connectComputer(store, computer);
  connectAnalysis(
    store,
    mock(async () => {
      throw Error("unavailable");
    }),
  );
  await Promise.resolve();
  store.getState().play({ from: "e2", to: "e4" });
  await vi.waitFor(() =>
    expect(store.getState().position.history).toHaveLength(2),
  );
  expect(store.getState().analysis.failed).toBe(true);
  const original = store.getState().session!.replies[0]!;
  expect(original).toMatchObject({ target: 10, waiting: true });
  store.getState().retryAnalysis();
  const retry = connectAnalysis(
    store,
    mock(async ({ moves }) =>
      reply(["e2e4", "e7e5", "g1f3"][moves?.length ?? 0]!),
    ),
  );
  await vi.waitFor(() =>
    expect(store.getState().session?.changes).toHaveLength(1),
  );
  expect(store.getState().session?.state.target).toBeGreaterThan(10);
  expect(store.getState().session?.replies).toEqual([original]);
  expect(computer.search).toHaveBeenCalledOnce();
  retry();
  stop?.();
});

it("uses the same material and move cutoffs for play and saved history", () => {
  expect(gamePhase(21, 10)).toBe("opening");
  expect(gamePhase(21, 11)).toBe("middlegame");
  expect(gamePhase(20, 1)).toBe("endgame");
});
