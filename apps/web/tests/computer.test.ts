import { it, expect, vi } from "vitest";
import { Game } from "@chessmind/chess-core";
import { type Engine, type SearchResult } from "@chessmind/engine";
import { createMatch } from "../features/game/store";
import { connectComputer } from "../features/game/computer";

function setup() {
  const store = createMatch();
  store
    .getState()
    .replace(new Game(), { human: "b", level: "Expert", moveTimeMs: 200 });
  let resolve!: (result: SearchResult) => void;
  const response = new Promise<SearchResult>((done) => {
    resolve = done;
  });
  const engine: Engine = {
    initialize: async () => {},
    cancel: vi.fn(),
    search: vi.fn(() => response),
  };
  connectComputer(store, engine);
  return { store, engine, resolve };
}
it("ignores a delayed move after a reset to the same FEN", async () => {
  const { store, engine, resolve } = setup();
  await Promise.resolve();
  expect(engine.search).toHaveBeenCalled();
  store.getState().replace(new Game(), null);
  expect(engine.cancel).toHaveBeenCalled();
  resolve({ bestMove: "e2e4", variations: [] });
  await Promise.resolve();
  expect(store.getState().position.history).toEqual([]);
});
it("requires a legal reply", async () => {
  const { store, resolve } = setup();
  await Promise.resolve();
  resolve({ bestMove: "e2e5", variations: [] });
  await Promise.resolve();
  expect(store.getState().status).toEqual("error");
  expect(store.getState().position.history).toEqual([]);
});

it("resignation during startup terminates the worker and ignores late failure", async () => {
  const store = createMatch();
  store
    .getState()
    .replace(new Game(), { human: "w", level: "Club", moveTimeMs: 200 });
  let reject!: (err: Error) => void;
  const engine: Engine = {
    initialize: () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
    search: vi.fn(),
    cancel: vi.fn(),
  };
  const stop = connectComputer(store, engine);
  store.getState().finish("resign");
  expect(engine.cancel).toHaveBeenCalledOnce();
  reject(Error("late failure"));
  await Promise.resolve();
  await Promise.resolve();
  expect(store.getState().status).toBe("ready");
  stop?.();
  expect(engine.cancel).toHaveBeenCalledOnce();
});
