import { DEFAULT_POSITION } from "@chessmind/chess-core";
import type { Archive } from "../app/dashboard/history";

// Synthetic analysis for rendering and replay tests only.
export function archive(): Archive {
  const saved_at = "2026-01-01T12:00:00Z";
  const sample = { games: 3, moves: 12, errors: 3, recurring: true };
  return {
    version: 1,
    profile: {
      ratings: [
        { saved_at, prior: 1450, prediction: null },
        {
          saved_at: "2026-01-02T12:00:00Z",
          prior: 1480,
          prediction: { rating: 1570, radius: 300, model_version: "test" },
        },
      ],
      progress: [{ ...sample, error_rate: 0.25, through: saved_at }],
      phase: { opening: sample },
      piece: { p: { ...sample } },
      clock: {},
      recurring_tactics: { "Reply: Checkmate": 3 },
    },
    games: [
      {
        saved_at,
        game: {
          game_id: "example",
          mode: "local",
          player: "w",
          result: "0-1",
          reason: "Checkmate",
          starting_fen: DEFAULT_POSITION,
          imported: 2,
          moves: ["f2f3", "e7e5", "g2g4", "d8h4"].map((uci, i) => ({
            uci,
            san: ["f3", "e5", "g4", "Qh4#"][i]!,
            piece: i === 3 ? "q" : "p",
            color: i % 2 ? "b" : "w",
            phase: "opening",
            analysis: {
              change: 0,
              cp: null,
              grade: i === 2 ? "Blunder" : "Best",
              confidence: "Moderate",
              alternative: i === 2 ? "e2e4" : null,
              motifs: [],
            },
          })),
        },
      },
    ],
  };
}
