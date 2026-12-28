import {
  Game,
  type Color,
  type Play,
  type Position,
} from "@chessmind/chess-core";
import { createStore } from "zustand/vanilla";

export const levels = { Casual: 0, Club: 10, Expert: 20 };
export type Opponent = {
  human: Color;
  level: keyof typeof levels;
  moveTimeMs: number;
};
export type Match = {
  gameId: number;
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
      set({ position: game.snapshot() });
    }
    return {
      gameId: 0,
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
          position: game.snapshot(),
          opponent,
          status: opponent ? "loading" : "ready",
        }));
      },
      exportPgn: () => game.pgn(),
    };
  });
}
