import { Game, type Play } from "@chessmind/chess-core";
import { createStore } from "zustand/vanilla";

export function createMatch() {
  let game = new Game();
  return createStore<{
    gameId: number;
    position: ReturnType<Game["snapshot"]>;
    play: (move: Play) => void;
    finish: (reason: Parameters<Game["finish"]>[0]) => void;
    replace: (next: Game) => void;
    exportPgn: () => string;
  }>((set) => {
    function publish() {
      set({ position: game.snapshot() });
    }
    return {
      gameId: 0,
      position: game.snapshot(),
      play(move) {
        game.play(move);
        publish();
      },
      finish(reason) {
        game.finish(reason);
        publish();
      },
      replace(next) {
        game = next;
        set((state) => ({
          gameId: state.gameId + 1,
          position: next.snapshot(),
        }));
      },
      exportPgn: () => game.pgn(),
    };
  });
}
