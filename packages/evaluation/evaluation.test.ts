import { expect, it, vi } from "vitest";
import { Game, moveFacts } from "@chessmind/chess-core";
import type { Engine } from "@chessmind/engine";
import {
  whiteScore,
  analyze,
  chance,
  evaluate,
  loss,
  type Score,
  type Evaluation,
} from "./index";

const cp = (value: number): Score => ({ unit: "cp", value });
const mate: Score = { unit: "mate", winner: "b", distance: 1 };
const start = new Game().snapshot().fen;
const played = Game.fromPgn("1. f3 *").snapshot().history[0]!;
const before: Evaluation = {
  depth: 12,
  score: cp(0),
  best: moveFacts(start, "e2e4"),
};

it("normalizes both score kinds from the side to move to White", () => {
  expect(whiteScore({ unit: "cp", value: 73 }, "b")).toEqual(cp(-73));
  expect(whiteScore({ unit: "cp", value: 73 }, "w")).toEqual(cp(73));
  expect(whiteScore({ unit: "mate", value: -1 }, "w")).toEqual(mate);
  expect(whiteScore({ unit: "mate", value: 1 }, "b")).toEqual(mate);
  expect(whiteScore({ unit: "mate", value: -3 }, "b")).toEqual({
    unit: "mate",
    distance: 3,
    winner: "w",
  });
  expect(() => whiteScore({ unit: "mate", value: 0 }, "b")).toThrow();
});
it("measures loss and chances from the mover's side", () => {
  expect(loss(cp(-20), cp(120), "b")).toBe(140);
  expect(loss(cp(-20), cp(120), "w")).toBe(0);
  expect(loss(cp(30), mate, "b")).toBeNull();
  expect(chance(cp(0), "w")).toBe(0.5);
  expect(chance(cp(100), "w") + chance(cp(100), "b")).toBeCloseTo(1);
  expect(chance(mate, "b")).toBe(1);
  expect(chance(mate, "w")).toBe(0);
  const black = Game.fromPgn("1. e4 f6 *").snapshot().history[1]!;
  const report = analyze(
    black,
    { ...before, best: moveFacts(black.before, "e7e5") },
    { ...before, score: cp(100) },
  );
  expect(report.change).toBeCloseTo(-9.87, 2);
  expect(report.cp).toBe(100);
  expect(report.alternative?.san).toBe("e5");
});
it.each([
  [0, "Good"],
  [25, "Good"],
  [26, "Inaccuracy"],
  [75, "Inaccuracy"],
  [76, "Mistake"],
  [175, "Mistake"],
  [176, "Blunder"],
] as const)("classifies %i cp as %s", (amount, grade) => {
  const result = analyze(played, before, { ...before, score: cp(-amount) });
  expect(result.grade).toBe(grade);
  expect(result.alternative?.san).toBe(amount ? "e4" : undefined);
});
it("flags contradictory shallow searches and avoids suggesting the played move", () => {
  const report = analyze(
    played,
    { ...before, best: moveFacts(start, "f2f3") },
    { ...before, depth: 6, score: cp(-90) },
  );
  expect(report.confidence).toBe("Low");
  expect(report.alternative).toBeNull();
});
it("handles Fool's Mate without synthetic centipawns", async () => {
  const position = Game.fromPgn("1. f3 e5 2. g4 Qh4#").snapshot();
  const blunder = position.history[2]!,
    finish = position.history[3]!;
  const losing = {
    ...before,
    score: mate,
    best: moveFacts(finish.before, "d8h4"),
  };
  const actual = analyze(
    blunder,
    { ...before, best: moveFacts(blunder.before, "e2e4") },
    losing,
  );
  expect(actual).toMatchObject({ cp: null, grade: "Blunder", change: -50 });
  const engine = { initialize: vi.fn(), cancel: vi.fn(), search: vi.fn() };
  const terminal = await evaluate(engine, position, 4);
  expect(terminal.score).toEqual({ ...mate, distance: 0 });
  expect(engine.search).not.toHaveBeenCalled();
  expect(analyze(finish, losing, terminal)).toMatchObject({
    grade: "Best",
    motifs: ["Checkmate"],
    cp: null,
  });
  const missed = Game.fromPgn("1. f3 e5 2. g4 d6 *").snapshot().history[3]!;
  const report = analyze(missed, losing, before);
  expect(report.grade).toBe("Missed mate");
  expect(report.alternative?.san).toBe("Qh4#");
});
it("separates stalemate from resignation and rejects an illegal PV", async () => {
  const engine: Engine = {
    initialize: vi.fn(),
    cancel: vi.fn(),
    search: vi.fn(async () => ({
      bestMove: "e2e5",
      variations: [
        {
          depth: 10,
          rank: 1,
          score: { unit: "cp" as const, value: 0 },
          moves: ["e2e5"],
        },
      ],
    })),
  };
  const stale = new Game("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1");
  expect((await evaluate(engine, stale.snapshot(), 0)).score).toEqual(cp(0));
  const game = new Game();
  game.finish("resign");
  await expect(evaluate(engine, game.snapshot(), 0)).rejects.toThrow(
    "Illegal analysis move",
  );
});
it("verifies a knight fork, double check, promotion and en passant", () => {
  expect(moveFacts("3k3r/8/8/4N3/8/8/8/K7 w - - 0 1", "e5f7").motifs).toEqual([
    "Check",
    "Knight fork",
  ]);
  expect(moveFacts("4k3/8/8/8/8/8/4B3/K3R3 w - - 0 1", "e2b5").motifs).toEqual([
    "Double check",
  ]);
  expect(moveFacts("7k/P7/8/8/8/8/8/7K w - - 0 1", "a7a8n").motifs).toEqual([
    "Promotion",
  ]);
  expect(moveFacts("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", "e5d6").motifs).toEqual(
    ["En passant"],
  );
  expect(moveFacts(start, "g1f3").motifs).toEqual([]);
});
it("identifies an only legal move", () => {
  const game = new Game("7k/8/6K1/8/8/8/8/7R b - - 0 1");
  const move = game.snapshot().legal[0]!;
  game.play(move);
  const played = game.snapshot().history[0]!;
  const best = moveFacts(played.before, played.uci);
  expect(analyze(played, { ...before, best }, before).grade).toBe("Forced");
});
