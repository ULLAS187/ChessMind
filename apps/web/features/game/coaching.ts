import { Game, toUci } from "@chessmind/chess-core";
import type { Analysis } from "@chessmind/evaluation";

export type Level = "beginner" | "intermediate";
const tips = {
  beginner: {
    safety: "Which squares around your king need protection?",
    candidates: "Try two moves in your head before choosing one.",
    forcing: "Look for checks and captures for both sides.",
    replay: "Imagine the board after your opponent moves.",
  },
  intermediate: {
    safety: "Check escape squares and lines into your king before committing.",
    candidates:
      "Compare candidate moves against the strongest response to each.",
    forcing:
      "Calculate forcing replies before evaluating quieter continuations.",
    replay:
      "Replay the position from the other side and identify its best plan.",
  },
};
type Tip = keyof typeof tips.beginner;
export type Plan = {
  style: "guided" | "direct";
  tip: Tip;
  source: "gemini" | "ollama" | "local";
};

export function facts(report: Analysis, level: Level) {
  const { move, after, alternative, grade, motifs, cp, confidence } = report;
  return {
    level,
    grade,
    played: move.uci,
    alternative: alternative?.uci ?? null,
    reply: after.best?.uci ?? null,
    played_motifs: motifs,
    alternative_motifs: alternative?.motifs ?? [],
    reply_motifs: after.best?.motifs ?? [],
    loss: cp,
    mate_against:
      after.score.unit === "mate" && after.score.winner !== move.color,
    low_confidence: confidence === "Low",
  };
}

export function validate(
  value: unknown,
  expected: ReturnType<typeof facts>,
): Plan | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    Object.keys(v).length !== 6 ||
    (v.style !== "guided" && v.style !== "direct") ||
    v.played !== expected.played ||
    v.alternative !== expected.alternative ||
    v.reply !== expected.reply ||
    (v.source !== "gemini" && v.source !== "ollama" && v.source !== "local") ||
    typeof v.tip !== "string" ||
    !Object.hasOwn(tips.beginner, v.tip)
  )
    return null;
  return { style: v.style, tip: v.tip as Tip, source: v.source };
}

function tactic(motifs: string[]) {
  if (motifs.includes("Checkmate")) return "gives checkmate";
  if (motifs.includes("Knight fork"))
    return "attacks two or more major targets with one knight";
  if (motifs.includes("Double check")) return "checks the king with two pieces";
  if (motifs.includes("Check")) return "forces a response to check";
  if (motifs.includes("Promotion")) return "turns a pawn into a new piece";
  if (motifs.includes("En passant")) return "captures a pawn en passant";
}

function assessment(report: Analysis, level: Level) {
  const { move, grade, motifs, cp, after } = report;
  if (motifs.includes("Checkmate")) return move.san + " gives checkmate.";
  if (grade === "Forced") return move.san + " was the only legal move.";
  const action = tactic(motifs);
  if (action) return move.san + " " + action + ".";
  if (grade === "Missed mate")
    return "Stockfish saw a forced mate before " + move.san + ".";
  if (after.score.unit === "mate")
    return after.score.winner === move.color
      ? "Stockfish sees a forced mate for the mover."
      : "Stockfish sees a forced mate against the mover after " +
          move.san +
          ".";
  if (grade === "Escaped mate")
    return "Stockfish no longer sees a forced mate against the mover.";
  if (grade === "Best") return move.san + " matched the engine’s first choice.";
  if (level === "intermediate" && cp !== null)
    return move.san + " cost an estimated " + cp + " centipawns.";
  if (grade === "Good") return move.san + " gave up little or no advantage.";
  return "Stockfish found a better option than " + move.san + ".";
}

// Only describe a defense after checking the same reply on the alternative board.
function defense(report: Analysis) {
  const { alternative, move, after } = report;
  const reply = after.best;
  if (!alternative || !reply?.motifs.includes("Checkmate")) return;
  const board = new Game(move.before);
  const candidate = board
    .snapshot()
    .legal.find((m) => toUci(m) === alternative.uci);
  if (!candidate) return;
  board.play(candidate);
  const response = board.snapshot().legal.find((m) => toUci(m) === reply.uci);
  if (!response) return "prevents that mating reply";
  board.play(response);
  const result = board.snapshot();
  if (result.legal.length)
    return result.check
      ? "leaves a legal escape from that check"
      : "keeps that reply from giving check";
}

export function explain(report: Analysis, level: Level, plan?: Plan) {
  const { move, grade, after, alternative, motifs, confidence } = report;
  const reply = after.best;
  const threat = reply && tactic(reply.motifs);
  const missed = alternative && tactic(alternative.motifs);
  const mateAgainst =
    after.score.unit === "mate" && after.score.winner !== move.color;
  const guided = plan?.style === "guided" && confidence !== "Low";
  const sentences = [assessment(report, level)];
  if (motifs.includes("Checkmate"))
    return sentences[0] + " The king has no legal escape.";
  if (reply && (threat || mateAgainst))
    sentences.push(
      "After " +
        move.san +
        ", " +
        reply.san +
        " " +
        (threat || "starts the mating line") +
        ".",
    );
  if (alternative) {
    const why =
      defense(report) ||
      missed ||
      (grade === "Missed mate"
        ? "starts the mating line"
        : mateAgainst
          ? "was the engine’s first choice in the earlier position"
          : "scored higher in the engine comparison");
    sentences.push(
      guided
        ? "Can you see why Stockfish preferred " + alternative.san + "?"
        : "Instead, " + alternative.san + " " + why + ".",
    );
    if (guided) sentences.push("It " + why + ".");
  }
  if (confidence === "Low" && sentences.length < 4)
    sentences.push("Treat this short or inconsistent search cautiously.");
  if (sentences.length < 4) {
    const tip =
      plan?.tip ??
      (mateAgainst
        ? "safety"
        : threat || missed
          ? "forcing"
          : alternative
            ? "candidates"
            : "replay");
    sentences.push(tips[level][tip]);
  }

  return sentences.join(" ");
}
