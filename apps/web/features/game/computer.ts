import { UciEngine, type Engine } from "@chessmind/engine";
import type { Position } from "@chessmind/chess-core";
import { levels, type createMatch } from "./store";

export const workerUrl = "/stockfish/stockfish-19-lite-single.js";

export function connectComputer(
  store: ReturnType<typeof createMatch>,
  engine: Engine = new UciEngine(() => new Worker(workerUrl)),
) {
  const { gameId, opponent } = store.getState();
  if (!opponent) return;
  const { human, level, moveTimeMs } = opponent;
  let active = true;
  let ready = false;
  const current = () => active && store.getState().gameId === gameId;

  function fail() {
    if (!current()) return;
    ready = false;
    engine.cancel();
    store.setState({ status: "error" });
  }

  async function respond(position: Position) {
    if (!current() || !ready) return;
    if (position.outcome) {
      ready = false;
      engine.cancel();
      store.setState({ status: "ready" });
      return;
    }
    if (position.turn === human) {
      store.setState({ status: "ready" });
      return;
    }
    store.setState({ status: "thinking" });
    try {
      const result = await engine.search({
        fen: position.startingFen,
        moves: position.history.map((m) => m.uci),
        skill: levels[level],
        multiPV: 3,
        moveTimeMs,
      });
      if (!current() || store.getState().position !== position) return;
      const move = position.legal.find(
        (m) => m.from + m.to + (m.promotion ?? "") === result.bestMove,
      );
      if (!move) throw Error("Illegal engine reply");
      store.getState().play(move);
    } catch {
      if (store.getState().position === position) fail();
    }
  }

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.gameId !== gameId) {
      disconnect();
      return;
    }
    if (state.position !== previous.position) void respond(state.position);
  });
  function disconnect() {
    active = false;
    unsubscribe();
    engine.cancel();
  }
  if (!store.getState().position.outcome) {
    void engine
      .initialize()
      .then(() => {
        if (!current()) return;
        ready = true;
        return respond(store.getState().position);
      })
      .catch(fail);
  }
  return disconnect;
}
