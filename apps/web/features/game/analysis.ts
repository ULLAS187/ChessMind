import { DEFAULT_POSITION } from "@chessmind/chess-core";
import { analyze, evaluate, type Evaluation } from "@chessmind/evaluation";
import { createReportLog, type Reports } from "./reports";
import { applyReports } from "./adaptive";
import { createStockfish } from "./worker";
import type { Engine } from "@chessmind/engine";
import type { createMatch } from "./store";

export type AnalysisState = {
  reports: Reports;
  current?: Evaluation;
  failed: boolean;
};

export function emptyAnalysis(): AnalysisState {
  return { reports: new Map(), failed: false };
}

// New moves have priority over earlier PGN plies. Adjacent moves share one search.
export function connectAnalysis(
  store: ReturnType<typeof createMatch>,
  engine: Engine = createStockfish(),
) {
  const { gameId, analysisId } = store.getState();
  let active = true;
  let running = false;
  const reports = createReportLog();
  const pending: number[] = [];
  let queuedThrough = 0;
  const scores = new Map<number, Evaluation>();
  function disconnect() {
    if (!active) return;
    active = false;
    unsubscribe();
    engine.cancel();
  }
  function publish(failed = false) {
    if (!active) return;
    const count = store.getState().position.history.length;
    const analysis = {
      reports: reports.snapshot(),
      current: scores.get(count),
      failed,
    };
    store.setState((state) => ({
      analysis,
      session: applyReports(state.session, analysis),
    }));
  }
  async function run() {
    if (running || !active) return;
    const start = store.getState().position;
    if (!start.history.length && start.fen === DEFAULT_POSITION) return;
    running = true;
    try {
      if (start.history.length || !start.boardOutcome)
        await engine.initialize();
      while (active) {
        const position = store.getState().position;
        const { history } = position;
        while (queuedThrough < history.length) pending.push(++queuedThrough);
        const ply = pending.pop() ?? 0;
        const move = history[ply - 1];
        if (!move && scores.has(history.length)) {
          if (position.outcome) disconnect();
          break;
        }
        const points = move ? [ply, ply - 1] : [history.length];
        for (const point of points) {
          if (scores.has(point)) continue;
          const evaluation = await evaluate(engine, position, point);
          if (!active) return;
          scores.set(point, evaluation);
        }
        if (move)
          reports.append(
            ply,
            analyze(move, scores.get(ply - 1)!, scores.get(ply)!),
          );
        publish();
      }
    } catch {
      publish(true);
      disconnect();
    } finally {
      running = false;
    }
  }
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.gameId !== gameId || state.analysisId !== analysisId) {
      disconnect();
      return;
    }
    if (state.position !== previous.position) void run();
  });
  void run();
  return disconnect;
}
