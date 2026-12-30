import { expect, it } from "vitest";
import { Game, moveFacts, toUci } from "@chessmind/chess-core";
import { analyze, type Evaluation } from "@chessmind/evaluation";
import { facts, explain, validate } from "../features/game/coaching";

// Hand-labelled board facts. Synthetic scores isolate rendering from timed search.
const positions = [
  [
    "3k3r/8/8/4N3/8/8/8/K7 w - - 0 1",
    "e5f7",
    "Nf7+",
    ["Check", "Knight fork"],
    "attacks two or more major targets with one knight",
  ],
  [
    "4k3/8/8/8/8/8/4B3/K3R3 w - - 0 1",
    "e2b5",
    "Bb5+",
    ["Double check"],
    "checks the king with two pieces",
  ],
  [
    "7k/P7/8/8/8/8/8/7K w - - 0 1",
    "a7a8n",
    "a8=N",
    ["Promotion"],
    "turns a pawn into a new piece",
  ],
  [
    "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2",
    "e5d6",
    "exd6",
    ["En passant"],
    "captures a pawn en passant",
  ],
  [
    "7k/8/6K1/8/8/8/8/7R b - - 0 1",
    "h8g8",
    "Kg8",
    [],
    "was the only legal move",
  ],
  [
    "4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1",
    "e1c1",
    "O-O-O",
    [],
    "was the best move Stockfish found",
  ],
  [
    "4k3/8/8/8/8/8/R7/K7 w - - 0 1",
    "a2e2",
    "Re2+",
    ["Check"],
    "puts the king in check",
  ],
  [
    "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
    "g6g7",
    "Qg7#",
    ["Checkmate"],
    "gives checkmate",
  ],
] as const;
const neutral: Evaluation = {
  depth: 12,
  best: null,
  score: { unit: "cp", value: 0 },
};
it.each(positions)(
  "coach board facts %s %s",
  (fen, uci, san, motifs, claim) => {
    const game = new Game(fen);
    const move = game.snapshot().legal.find((play) => toUci(play) === uci);
    expect(move).toBeDefined();
    game.play(move!);
    const played = game.snapshot().history[0]!;
    const report = analyze(
      played,
      { ...neutral, best: moveFacts(fen, uci) },
      neutral,
    );
    const payload = facts(report);
    expect(played.san).toBe(san);
    expect(payload.played_motifs).toEqual(motifs);
    expect(payload.played).toBe(uci);
    expect(explain(report).split(". ")[0]).toBe(san + " " + claim);
    const plan = {
      source: "local",
      style: "guided",
      tip: "safety",
      played: uci,
      alternative: null,
      reply: null,
    };
    expect(validate(plan, payload)).not.toBeNull();
    for (const role of ["played", "alternative", "reply"]) {
      expect(
        validate(
          { ...plan, [role]: role === "played" ? "b2b3" : uci },
          payload,
        ),
      ).toBeNull();
    }
  },
);
