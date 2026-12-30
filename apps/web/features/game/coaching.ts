import { Game, side, toUci } from "@chessmind/chess-core";
import type { Analysis } from "@chessmind/evaluation";

const tips = {
  safety: "Which squares around your king need protection?",
  candidates: "Compare two moves and ask how your opponent might reply.",
  forcing: "Look for checks and captures for both sides.",
  replay: "What would you play if you were your opponent?",
};
type Tip = keyof typeof tips;
export type Plan = {
  style: "guided" | "direct";
  tip: Tip;
  source: "gemini" | "ollama" | "local";
};

export function facts(report: Analysis) {
  const { move, after, alternative, grade, motifs, cp, confidence } = report;
  return {
    level: "beginner" as const,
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
    !Object.hasOwn(tips, v.tip)
  )
    return null;
  return { style: v.style, tip: v.tip as Tip, source: v.source };
}

function tactic(motifs: string[]) {
  if (motifs.includes("Checkmate")) return "gives checkmate";
  if (motifs.includes("Knight fork"))
    return "attacks two or more major targets with one knight";
  if (motifs.includes("Double check")) return "checks the king with two pieces";
  if (motifs.includes("Check")) return "puts the king in check";
  if (motifs.includes("Promotion")) return "turns a pawn into a new piece";
  if (motifs.includes("En passant")) return "captures a pawn en passant";
}

function assessment(report: Analysis) {
  const { move, grade, motifs, after } = report;
  if (motifs.includes("Checkmate")) return move.san + " gives checkmate.";
  if (grade === "Forced") return move.san + " was the only legal move.";
  const action = tactic(motifs);
  if (action) return move.san + " " + action + ".";
  if (grade === "Missed mate")
    return (
      side(move.color) +
      " could have forced checkmate instead of playing " +
      move.san +
      "."
    );
  if (after.score.unit === "mate")
    return after.score.winner === move.color
      ? side(move.color) + " can force checkmate."
      : side(after.score.winner) +
          " can force checkmate after " +
          move.san +
          ".";
  if (grade === "Escaped mate")
    return side(move.color) + " escaped the checkmate threat.";
  if (grade === "Best") return move.san + " was the best move Stockfish found.";
  if (grade === "Good") return move.san + " was a good move.";
  return move.san + " gave the other side a better chance.";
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

function suggestion(move: NonNullable<Analysis["alternative"]>) {
  if (move.san.startsWith("O-O"))
    return (
      "try castling " +
      (move.san.startsWith("O-O-O") ? "queenside" : "kingside") +
      " (" +
      move.san +
      ")"
    );
  const pieces: Record<string, string> = {
    K: "king",
    Q: "queen",
    R: "rook",
    B: "bishop",
    N: "knight",
  };
  const piece = pieces[move.san.charAt(0)] ?? "pawn";
  return (
    "try moving the " +
    piece +
    " from " +
    move.from +
    " to " +
    move.to +
    " (" +
    move.san +
    ")"
  );
}

export function explain(report: Analysis, plan?: Plan) {
  const { move, grade, after, alternative, motifs, confidence } = report;
  const reply = after.best;
  const threat = reply && tactic(reply.motifs);
  const missed = alternative && tactic(alternative.motifs);
  const mateAgainst =
    after.score.unit === "mate" && after.score.winner !== move.color;
  const guided = plan?.style === "guided" && confidence !== "Low";
  const sentences = [assessment(report)];
  if (motifs.includes("Checkmate"))
    return sentences[0] + " The king has no legal escape.";
  if (reply && (threat || mateAgainst))
    sentences.push(
      "After " +
        move.san +
        ", " +
        reply.san +
        " " +
        (threat || "sets up checkmate") +
        ".",
    );
  if (alternative) {
    const why =
      defense(report) ||
      missed ||
      (grade === "Missed mate"
        ? "sets up checkmate"
        : mateAgainst
          ? "was the best move Stockfish found"
          : "would have left you in a better position");
    if (!missed && !mateAgainst && grade !== "Missed mate" && !guided) {
      sentences[0] =
        "Instead of " + move.san + ", " + suggestion(alternative) + ".";
    } else
      sentences.push(
        guided
          ? "Can you see why Stockfish preferred " + alternative.san + "?"
          : "Instead, " + alternative.san + " " + why + ".",
      );
    if (guided) sentences.push("It " + why + ".");
  }
  if (confidence === "Low" && sentences.length < 4)
    sentences.push("A longer search might give a different answer.");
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
    sentences.push(tips[tip]);
  }

  return sentences.join(" ");
}
