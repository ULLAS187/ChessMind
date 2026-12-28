import {
  Game,
  type Color,
  type Play,
  type Position,
} from "@chessmind/chess-core";
import { emptyAnalysis, type AnalysisState } from "./analysis";
import { createStore } from "zustand/vanilla";

export const levels = { Casual: 0, Club: 10, Expert: 20 };
export type Opponent = {
  human: Color;
  level: keyof typeof levels;
  moveTimeMs: number;
};
export type Match = {
  gameId: number;
  analysisId: number;
  analysis: AnalysisState;
  retryAnalysis: () => void;
  position: Position;
  opponent: Opponent | null;
  status: "loading" | "ready" | "thinking" | "error";
  play: (move: Play) => void;
  finish: (reason: Parameters<Game["finish"]>[0]) => void;
  replace: (next: Game, opponent?: Opponent | null) => void;
  reconnect: (opponent: Opponent | null) => void;
  exportPgn: () => string;
};

export function createMatch() {
  let game = new Game();
  return createStore<Match>((set, get) => {
    function publish() {
      const position = game.snapshot();
      set((state) => ({
        position,
        analysis: {
          ...state.analysis,
          current:
            position.history.length === state.position.history.length
              ? state.analysis.current
              : undefined,
        },
      }));
    }
    return {
      gameId: 0,
      analysisId: 0,
      analysis: emptyAnalysis(),
      retryAnalysis() {
        set((state) => ({
          analysisId: state.analysisId + 1,
          analysis: emptyAnalysis(),
        }));
      },
      position: game.snapshot(),
      opponent: null,
      status: "ready",
      play(move) {
        game.play(move);
        publish();
      },
      finish(reason) {
        game.finish(reason);
        publish();
      },
      replace(next, opponent = get().opponent) {
        game = next;
        get().reconnect(opponent);
      },
      reconnect(opponent) {
        set((state) => ({
          gameId: state.gameId + 1,
          analysis: emptyAnalysis(),
          position: game.snapshot(),
          opponent,
          status: opponent ? "loading" : "ready",
        }));
      },
      exportPgn: () => game.pgn(),
    };
  });
}
