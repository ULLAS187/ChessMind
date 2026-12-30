import {
  Game,
  moveFacts,
  type Color,
  type PieceSymbol,
  type Play,
} from "@chessmind/chess-core";

type Sample = {
  recurring: boolean | null;
  errors: number;
  moves: number;
  games: number;
};
export type SavedMove = {
  color: Color;
  piece: PieceSymbol;
  phase: string;
  san: string;
  uci: string;
  analysis: {
    grade: string;
    confidence: string;
    cp: number | null;
    change: number;
    alternative: string | null;
    motifs: string[];
  };
  adjustment?: { previous: number; target: number; reason: string } | null;
  reply?: { target: number; searchedDepth: number; reason: string } | null;
};
export type SavedGame = {
  game_id: string;
  player: Color;
  mode: string;
  personality?: string | null;
  result: string;
  reason: string;
  starting_fen: string;
  imported: number;
  moves: SavedMove[];
};
export type Archive = {
  version: 1;
  games: { saved_at: string; game: SavedGame }[];
  profile: {
    ratings: {
      saved_at: string;
      prior: number | null;
      prediction: {
        rating: number;
        radius: number;
        model_version: string;
      } | null;
    }[];
    progress: (Sample & { through: string; error_rate: number })[];
    recurring_tactics: Record<string, number>;
    phase: Record<string, Sample>;
    piece: Record<string, Sample>;
    clock: Record<string, Sample>;
  };
};
export function parseArchive(data: Archive) {
  const p = data?.profile;
  if (
    data?.version !== 1 ||
    !Array.isArray(data.games) ||
    !Array.isArray(p?.ratings) ||
    !Array.isArray(p.progress) ||
    !p.phase ||
    !p.piece ||
    !p.clock ||
    !p.recurring_tactics ||
    data.games.some(
      ({ game }) =>
        !game.game_id ||
        !Array.isArray(game.moves) ||
        !game.moves.length ||
        game.moves.some(
          (m) => !m.analysis || typeof m.analysis.change !== "number",
        ),
    )
  )
    throw Error("Invalid archive");
  return data;
}

export function replay(record: SavedGame) {
  const game = new Game(record.starting_fen);
  for (const { uci } of record.moves) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw Error("Invalid move");
    game.play({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    } as Play);
  }
  const { history, boardOutcome } = game.snapshot();
  if (boardOutcome && boardOutcome.score !== record.result)
    throw Error("Invalid result");
  return history.map((move, i) => {
    const saved = record.moves[i]!;
    if (
      move.san !== saved.san ||
      move.color !== saved.color ||
      move.piece !== saved.piece ||
      move.uci !== saved.uci
    )
      throw Error("Inconsistent move");
    const best = saved.analysis.alternative;
    const alternative =
      best && best !== move.uci ? moveFacts(move.before, best) : null;
    return { ...move, saved, alternative };
  });
}

export function trainable(game: SavedGame, index: number) {
  const move = game.moves[index];
  return (
    !!move &&
    index >= game.imported &&
    move.color === game.player &&
    move.analysis.confidence !== "Low" &&
    ["Mistake", "Blunder", "Missed mate"].includes(move.analysis.grade) &&
    !!move.analysis.alternative &&
    move.analysis.alternative !== move.uci
  );
}
export function exercises(games: Archive["games"]) {
  return [...games]
    .reverse()
    .flatMap(({ game, saved_at }) =>
      game.moves.flatMap((move, index) =>
        trainable(game, index) ? [{ game, index, move, saved_at }] : [],
      ),
    );
}
export function weaknesses(p: Archive["profile"]) {
  const pieces: Record<string, string> = {
    p: "Pawn",
    r: "Rook",
    q: "Queen",
    k: "King",
    n: "Knight",
    b: "Bishop",
  };
  const tacticalTips: Record<string, string> = {
    "Missed mate": "Calculate forcing checks before committing to a move.",
    "Reply: Checkmate":
      "Check whether your king can escape each opposing check.",
    "Reply: Knight fork": "Look for knight jumps that attack two targets.",
    "Reply: Promotion":
      "Check whether the opponent can promote on the next move.",
    "Reply: En passant":
      "Before advancing two squares, check for an en passant capture.",
  };
  const items = Object.entries(p.recurring_tactics).map(([name, count]) => ({
    name,
    detail: count + " games",
    tip:
      tacticalTips[name] ??
      "Check your opponent’s forcing replies before moving.",
  }));
  for (const [kind, groups] of Object.entries({
    phase: p.phase,
    piece: p.piece,
    clock: p.clock,
  })) {
    for (const [label, s] of Object.entries(groups)) {
      if (!s.recurring) continue;
      const name =
        kind === "clock"
          ? label === "pressure"
            ? "Under time pressure"
            : "With time remaining"
          : (pieces[label] ?? label);
      items.push({
        name,
        detail: s.errors + " errors in " + s.moves + " moves",
        tip:
          kind === "piece"
            ? "Check which squares your " +
              name.toLowerCase() +
              " stops defending when it moves."
            : kind === "clock"
              ? "Use a short check, capture and threat scan before each move."
              : "Review your " +
                label +
                " positions and compare two candidate moves before choosing.",
      });
    }
  }
  return items;
}
