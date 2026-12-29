import { it, expect, vi, afterEach } from "vitest";
import { Game, toUci } from "@chessmind/chess-core";
import type { Engine } from "@chessmind/engine";
import { connectInference } from "../features/game/inference";
import { createMatch } from "../features/game/store";

const opening = Game.fromPgn(
  "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *",
).snapshot();
const prediction = {
  rating: 1700,
  confidence: 0.25,
  radius: 353,
  latency_ms: 1,
  model_version: "linear-v1-d8f20d616113",
};
function setup(request: typeof fetch) {
  const store = createMatch();
  store.getState().replace(new Game(), {
    human: "w",
    level: "Club",
    moveTimeMs: 200,
    adaptive: true,
    assist: true,
    prior: 1800,
  });
  const engine: Engine = {
    initialize: async () => {},
    cancel: vi.fn(),
    search: async ({ moves, independent }) => {
      if (!independent) throw Error("Search state must be cleared");
      const move = opening.history[moves?.length ?? 0]!.uci;
      return {
        bestMove: move,
        variations: [
          {
            rank: 1,
            depth: 5,
            moves: [move],
            score: { unit: "cp", value: 50 },
          },
        ],
      };
    },
  };
  connectInference(store, () => engine, request);
  for (const { uci } of opening.history) {
    store
      .getState()
      .play(store.getState().position.legal.find((m) => toUci(m) === uci)!);
  }
  return store;
}
afterEach(() => {
  vi.useRealTimers();
});
it("sends aggregate features once without ratings or history", async () => {
  const request = vi.fn<typeof fetch>(async () => Response.json(prediction));
  const store = setup(request);
  await vi.waitFor(() =>
    expect(store.getState().session?.inference?.status).toBe("ready"),
  );
  const data = JSON.parse(String(request.mock.calls[0]![1]?.body));
  expect(data).toEqual({
    depth: 5,
    schema_version: "opening-v1",
    features: {
      mean_loss: 0,
      loss_sd: 0,
      best_rate: 1,
      mistake_rate: 0,
      blunder_rate: 0,
      mean_choices: 26.7,
      capture_rate: 0,
      check_rate: 0,
      development: 2,
      castled: 1,
    },
  });
  expect(request).toHaveBeenCalledOnce();
});
it.each(["offline", "invalid", "version"])(
  "keeps play available on %s",
  async (kind) => {
    const store = setup(async () => {
      if (kind === "offline") throw Error("offline");
      return Response.json(
        kind === "invalid"
          ? { ...prediction, confidence: 2 }
          : { ...prediction, model_version: "other" },
      );
    });
    await vi.waitFor(() =>
      expect(store.getState().session?.inference?.status).toBe("fallback"),
    );
    store.getState().play({ from: "b1", to: "d2" });
    expect(store.getState().position.history).toHaveLength(21);
  },
);
it.each([true, false])(
  "ignores late predictions after timeout or reset (%s)",
  async (reset) => {
    vi.useFakeTimers();
    let resolve!: (r: Response) => void;
    const store = setup(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    await vi.advanceTimersByTimeAsync(1);
    if (reset) store.getState().replace(new Game());
    await vi.advanceTimersByTimeAsync(5001);
    resolve(Response.json(prediction));
    await vi.advanceTimersByTimeAsync(1);
    expect(store.getState().session?.inference?.status).toBe(
      reset ? "waiting" : "fallback",
    );
  },
);

it("cancels a pending estimate when the game ends", async () => {
  const store = setup(() => new Promise(() => {}));
  store.getState().finish("resign");
  expect(store.getState().session?.inference?.status).toBe("ended");
});
it("excludes imported games even when assistance is selected", () => {
  const store = createMatch();
  store.getState().replace(Game.fromPgn("1. e4 e5 *"), {
    human: "w",
    level: "Club",
    moveTimeMs: 200,
    adaptive: true,
    assist: true,
  });
  const worker = vi.fn();
  connectInference(store, worker);
  expect(worker).not.toHaveBeenCalled();
  expect(store.getState().session?.inference?.status).toBe("ineligible");
});
