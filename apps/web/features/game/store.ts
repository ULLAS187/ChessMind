import type { presets, Personality } from "@chessmind/adaptive-engine";
import {
  Game,
  type Color,
  type Play,
  type Position,
} from "@chessmind/chess-core";
import { emptyAnalysis, type AnalysisState } from "./analysis";
import { observe, startSession, type Session, type Decision } from "./adaptive";
import { createStore } from "zustand/vanilla";

export type Opponent = {
  human: Color;
  personality?: Personality;
  adaptive?: boolean;
  assist?: boolean;
  prior?: number;
  level: keyof typeof presets;
  moveTimeMs: number;
};
export const computerDefaults = { adaptive: true, moveTimeMs: 800 } as const;

export type Match = {
  recordId: () => string;
  imported: number;
  gameId: number;
  analysisId: number;
  analysis: AnalysisState;
  retryAnalysis: () => void;
  position: Position;
  opponent: Opponent | null;
  session: Session | null;
  status: "loading" | "ready" | "thinking" | "error";
  play: (move: Play, decision?: Decision) => void;
  finish: (reason: Parameters<Game["finish"]>[0]) => void;
  replace: (next: Game, opponent?: Opponent | null) => void;
  reconnect: (opponent: Opponent | null) => void;
  exportPgn: () => string;
};

function newRecord() {
  let id: string | undefined;
  return () => (id ??= crypto.randomUUID());
}

export function createMatch() {
  let game = new Game();
  return createStore<Match>((set, get) => {
    let turnStart = performance.now();
    function publish(decision?: Decision) {
      const position = game.snapshot();
      const before = get().position;
      let session = get().session;
      if (session && position.history.length > before.history.length) {
        if (before.turn === get().opponent?.human)
          session = observe(
            session,
            before,
            position,
            performance.now() - turnStart,
          );
        else if (decision)
          session = { ...session, replies: [...session.replies, decision] };
      }
      turnStart = performance.now();
      set((state) => ({
        session,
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
      recordId: newRecord(),
      imported: 0,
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
      session: null,
      status: "ready",
      play(move, decision) {
        game.play(move);
        publish(decision);
      },
      finish(reason) {
        game.finish(reason);
        publish();
      },
      replace(next, opponent = get().opponent) {
        game = next;
        const position = game.snapshot();
        turnStart = performance.now();
        set((state) => ({
          recordId: newRecord(),
          imported: position.history.length,
          gameId: state.gameId + 1,
          analysis: emptyAnalysis(),
          position,
          opponent,
          session: startSession(opponent, position),
          status: opponent ? "loading" : "ready",
        }));
      },
      reconnect(opponent) {
        set((state) => ({
          gameId: state.gameId + 1,
          analysis: emptyAnalysis(),
          position: game.snapshot(),
          opponent,
          session: opponent?.adaptive ? state.session : null,
          status: opponent ? "loading" : "ready",
        }));
      },
      exportPgn: () => game.pgn(),
    };
  });
}
