import { fixedSettings, settings } from "@chessmind/adaptive-engine";
import { selectReply } from "./adaptive";
import { createStockfish } from "./worker";
import type { Engine } from "@chessmind/engine";
import type { Position } from "@chessmind/chess-core";
import type { createMatch } from "./store";

const analysisWaitMs = 850;

export function connectComputer(
  store: ReturnType<typeof createMatch>,
  engine: Engine = createStockfish(),
) {
  const { gameId, opponent } = store.getState();
  if (!opponent) return;
  const { human, level, moveTimeMs } = opponent;
  let release: (() => void) | undefined;
  function waitForAnalysis() {
    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        stop();
        release = undefined;
        resolve();
      };
      const timer = setTimeout(finish, analysisWaitMs);
      const stop = store.subscribe((state) => {
        if (!state.session?.pending.length || state.analysis.failed) finish();
      });
      release = finish;
    });
  }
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
      const pending = store.getState();
      if (pending.session?.pending.length && !pending.analysis.failed)
        await waitForAnalysis();
      if (!current() || store.getState().position !== position) return;
      const { session } = store.getState();
      const config = session
        ? settings(session.state.target)
        : fixedSettings(level);
      const result = await engine.search({
        fen: position.startingFen,
        moves: position.history.map((m) => m.uci),
        ...config,
        moveTimeMs,
      });
      if (!current() || store.getState().position !== position) return;
      const decision = session
        ? selectReply(session, position, result, moveTimeMs)
        : undefined;
      const move = position.legal.find(
        (m) =>
          m.from + m.to + (m.promotion ?? "") ===
          (decision?.move ?? result.bestMove),
      );
      if (!move) throw Error("Illegal engine reply");
      store.getState().play(move, decision);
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
    release?.();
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
