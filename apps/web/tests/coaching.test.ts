import { expect, it } from "vitest";
import { Game, moveFacts } from "@chessmind/chess-core";
import { analyze } from "@chessmind/evaluation";
import { explain, facts, validate } from "../features/game/coaching";

const move = Game.fromPgn("1. f3 e5 2. g4 *").snapshot().history[2]!;
const report = analyze(
  move,
  {
    score: { unit: "cp", value: -40 },
    depth: 12,
    best: moveFacts(move.before, "e2e4"),
  },
  {
    score: { unit: "mate", winner: "b", distance: 1 },
    depth: 12,
    best: moveFacts(move.after, "d8h4"),
  },
);
const expected = facts(report, "beginner");
const response = {
  source: "ollama",
  style: "guided",
  tip: "safety",
  played: "g2g4",
  alternative: "e2e4",
  reply: "d8h4",
};

it("grounds separate pre-move alternatives and post-move threats", () => {
  expect(expected.reply_motifs).toEqual(["Checkmate"]);
  expect(explain(report, "beginner")).toContain(
    "Instead, e4 leaves a legal escape from that check",
  );
  expect(explain(report, "beginner")).toContain("Qh4# gives checkmate");
  const plan = validate(response, expected);
  expect(plan?.source).toBe("ollama");
  expect(explain(report, "intermediate", plan!)).toContain("Can you see why");
  expect(explain(report, "intermediate")).toContain("escape squares");
  expect(explain(report, "beginner")).not.toContain("escape squares");
});
it.each([
  { played: "a1a8" },
  { alternative: "d2d4" },
  { reply: "e2e4" },
  { source: "provider" },
  { tip: "constructor" },
  { style: "claim" },
  { extra: "Play Qh5" },
])("rejects unexpected advice %j", (change) => {
  expect(validate({ ...response, ...change }, expected)).toBeNull();
});
it("explains a missed mate from the mover's perspective", () => {
  const played = Game.fromPgn("1. f3 e5 2. g4 Nc6 *").snapshot().history[3]!;
  const missed = analyze(played, report.after, {
    score: { unit: "cp", value: -60 },
    depth: 12,
    best: moveFacts(played.after, "e2e4"),
  });
  expect(explain(missed, "beginner")).toContain(
    "Instead, Qh4# gives checkmate",
  );
});

it("does not promise a defense if the same mating reply still works", () => {
  const game = Game.fromPgn("1. f3 e5 2. g4 Nc6 3. a3 *");
  const played = game.snapshot().history[4]!;
  const losing = analyze(
    played,
    {
      score: { unit: "cp", value: -50 },
      depth: 12,
      best: moveFacts(played.before, "b2b3"),
    },
    {
      score: { unit: "mate", winner: "b", distance: 1 },
      depth: 12,
      best: moveFacts(played.after, "d8h4"),
    },
  );
  expect(explain(losing, "beginner")).not.toContain("legal escape");
});
