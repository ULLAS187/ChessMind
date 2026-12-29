import { expect, it, vi } from "vitest";
import { UciEngine, type Transport } from "./index";
const request = {
  fen: "7k/8/8/8/8/8/8/KR6 b - - 0 21",
  moves: ["h8h7"],
  skill: 10,
  multiPV: 2,
  moveTimeMs: 500,
  depth: 8,
};
function stub() {
  const port: Transport = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
  function emit(data: string) {
    port.onmessage?.call(port as Worker, new MessageEvent("message", { data }));
  }
  return { port, emit };
}
async function ready() {
  const { port, emit } = stub();
  const engine = new UciEngine(() => port);
  const init = engine.initialize();
  emit("uciok");
  emit("readyok");
  await init;
  return { engine, port, emit };
}
it("handshakes and collects latest variations independently of bestmove", async () => {
  const { engine, port, emit } = await ready();
  const pending = engine.search(request);
  expect(vi.mocked(port.postMessage).mock.calls.map((c) => c[0])).toEqual([
    "uci",
    "ucinewgame",
    "isready",
    "setoption name Skill Level value 10",
    "setoption name MultiPV value 2",
    "position fen " + request.fen + " moves h8h7",
    "go movetime 500 depth 8",
  ]);
  emit("info depth 7 multipv 1 score cp 480 pv b1b2");
  emit("info depth 8 multipv 2 score cp 493 nodes 92 pv b1b5 h7g6");
  emit("info depth 8 multipv 1 score mate -4 nodes 95 pv b1b6 h7g7");
  emit("bestmove b1b5 ponder h7g6");
  expect(await pending).toEqual({
    bestMove: "b1b5",
    variations: [
      {
        rank: 1,
        depth: 8,
        score: { unit: "mate", value: -4 },
        moves: ["b1b6", "h7g7"],
      },
      {
        rank: 2,
        depth: 8,
        score: { unit: "cp", value: 493 },
        moves: ["b1b5", "h7g6"],
      },
    ],
  });
});
it("rejects overlapping and malformed requests", async () => {
  const { engine, emit } = await ready();
  await expect(engine.search({ ...request, skill: 21 })).rejects.toThrow();
  await expect(
    engine.search({ ...request, fen: request.fen + "\nquit" }),
  ).rejects.toThrow();
  const pending = engine.search(request);
  await expect(engine.search(request)).rejects.toThrow("busy");
  emit("bestmove garbage");
  await expect(pending).rejects.toThrow();
});
it("isolates cancelled workers even during initialization", async () => {
  const old = stub(),
    next = stub();
  const engine = new UciEngine(
    vi.fn().mockReturnValueOnce(old.port).mockReturnValue(next.port),
  );
  const first = engine.initialize();
  engine.cancel();
  await expect(first).rejects.toMatchObject({ name: "AbortError" });
  const retry = engine.initialize();
  next.emit("uciok\nreadyok");
  await retry;
  const pending = engine.search(request);
  old.emit("bestmove b1b2");
  next.emit("bestmove b1b5");
  expect((await pending).bestMove).toBe("b1b5");
});
it("interrupts running search", async () => {
  const { engine, port } = await ready();
  const pending = engine.search(request);
  engine.cancel();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(port.terminate).toHaveBeenCalledOnce();
});
it("terminates a worker that never responds", async () => {
  vi.useFakeTimers();
  try {
    const { port } = stub();
    const pending = new UciEngine(() => port, 30).initialize();
    vi.advanceTimersByTime(31);
    await expect(pending).rejects.toThrow("timed out");
    expect(port.terminate).toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it("retains the last exact score when the search only gives a bound", async () => {
  const { engine, emit } = await ready();
  const pending = engine.search(request);
  emit("info depth 6 multipv 1 score cp 400 pv b1b2");
  emit("info depth 7 multipv 1 score cp 500 lowerbound pv b1b2");
  emit("bestmove b1b2");
  expect((await pending).variations[0]?.score.value).toBe(400);
});

it("ignores diagnostic text and malformed numeric tokens", async () => {
  const { engine, emit } = await ready();
  const pending = engine.search(request);
  emit("info depth 5 score cp 20 pv b1b2");
  emit("info string depth 7 score mate 1 pv b1b5");
  emit("info depth 8 score cp 12oops pv b1b5");
  emit("info depth 9 score cp 99999999999999999999 pv b1b5");
  emit("info depth 10 multipv 1bad score cp 70 pv b1b5");
  emit("bestmove b1b2");
  expect((await pending).variations[0]?.score).toEqual({
    unit: "cp",
    value: 20,
  });
});
