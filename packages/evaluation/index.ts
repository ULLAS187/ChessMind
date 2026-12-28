import { moveFacts, type Position, type Color } from "@chessmind/chess-core";
import type { Engine, Variation } from "@chessmind/engine";

export const limits = { skill: 20, multiPV: 1, depth: 12, moveTimeMs: 250 };
export const thresholds = {
  good: 25,
  inaccuracy: 75,
  mistake: 175,
  probabilityScale: 250,
  minDepth: 8,
  unexpectedDrop: 5,
};
export type Score =
  | { unit: "cp"; value: number }
  | { unit: "mate"; winner: Color; distance: number };
type Facts = ReturnType<typeof moveFacts>;
export type Evaluation = {
  score: Score;
  depth: number | null;
  best: Facts | null;
};
type Played = Position["history"][number];

export function whiteScore(score: Variation["score"], turn: Color): Score {
  if (score.unit === "cp")
    return {
      unit: "cp",
      value: (turn === "w" ? score.value : -score.value) || 0,
    };
  if (!score.value) throw Error("Mate zero needs a terminal position");
  return {
    unit: "mate",
    winner: score.value > 0 ? turn : turn === "w" ? "b" : "w",
    distance: Math.abs(score.value),
  };
}

export function chance(score: Score, color: Color) {
  if (score.unit === "mate") return score.winner === color ? 1 : 0;
  const cp = color === "w" ? score.value : -score.value;
  return 1 / (1 + Math.exp(-cp / thresholds.probabilityScale));
}

export function loss(before: Score, after: Score, color: Color) {
  if (before.unit !== "cp" || after.unit !== "cp") return null;
  return Math.max(0, (before.value - after.value) * (color === "w" ? 1 : -1));
}

export async function evaluate(
  engine: Engine,
  position: Position,
  ply: number,
): Promise<Evaluation> {
  const { history, startingFen, boardOutcome } = position;
  if (ply === history.length && boardOutcome) {
    const score: Score =
      boardOutcome.score === "1/2-1/2"
        ? { unit: "cp", value: 0 }
        : {
            unit: "mate",
            winner: boardOutcome.score === "1-0" ? "w" : "b",
            distance: 0,
          };
    return { score, best: null, depth: null };
  }
  const fen = ply === 0 ? startingFen : history[ply - 1]?.after;
  if (!fen) throw Error("Unknown position");
  const response = await engine.search({
    ...limits,
    fen: startingFen,
    moves: history.slice(0, ply).map((m) => m.uci),
  });
  const pv = response.variations.find((v) => v.rank === 1);
  const uci = pv?.moves[0];
  if (!pv || !uci || pv.depth < 1) throw Error("Missing engine evaluation");
  return {
    score: whiteScore(pv.score, fen.split(" ")[1] === "w" ? "w" : "b"),
    depth: pv.depth,
    best: moveFacts(fen, uci),
  };
}

function classify(
  before: Score,
  after: Score,
  mover: Color,
  cp: number | null,
  isBest: boolean,
  forced: boolean,
) {
  if (forced) return "Forced";
  if (isBest) return "Best";
  if (after.unit === "mate" && after.winner === mover) {
    if (after.distance === 0) return "Best";
    return "Winning";
  }
  if (before.unit === "mate" && before.winner === mover) return "Missed mate";
  if (after.unit === "mate")
    return before.unit === "mate" ? "Facing mate" : "Blunder";
  if (before.unit === "mate") return "Escaped mate";
  if (cp === null) throw Error("Missing loss");
  if (cp <= thresholds.good) return "Good";
  if (cp <= thresholds.inaccuracy) return "Inaccuracy";
  if (cp <= thresholds.mistake) return "Mistake";
  return "Blunder";
}

export function analyze(move: Played, before: Evaluation, after: Evaluation) {
  const played = moveFacts(move.before, move.uci);
  const best = before.best;
  if (!best) throw Error("No move from terminal position");
  const cp = loss(before.score, after.score, move.color);
  const change =
    100 * (chance(after.score, move.color) - chance(before.score, move.color));
  const grade = classify(
    before.score,
    after.score,
    move.color,
    cp,
    best.uci === move.uci,
    played.forced,
  );
  const depth = Math.min(before.depth ?? 0, after.depth ?? Infinity);
  const contradiction =
    best.uci === move.uci &&
    ((cp ?? 0) > thresholds.good || change < -thresholds.unexpectedDrop);
  const confidence =
    contradiction || depth < thresholds.minDepth
      ? "Low"
      : depth < limits.depth
        ? "Moderate"
        : "Full depth";
  const alternative =
    best.uci !== move.uci &&
    ((cp ?? 0) > 0 || grade === "Missed mate" || grade === "Blunder")
      ? best
      : null;
  return {
    move,
    before,
    after,
    grade,
    cp,
    change,
    confidence,
    alternative,
    motifs: played.motifs,
  } as const;
}
export type Analysis = ReturnType<typeof analyze>;
