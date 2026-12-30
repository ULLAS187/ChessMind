import {
  choose,
  personalities,
  type Personality,
  initial,
  presets,
  update,
  settings,
  type Candidate,
  type State,
  type Evidence,
  type Selection,
} from "@chessmind/adaptive-engine";
import {
  DEFAULT_POSITION,
  permitsDraw,
  toUci,
  type Position,
} from "@chessmind/chess-core";
import type { SearchResult } from "@chessmind/engine";
import type { AnalysisState } from "./analysis";
import type { Opponent } from "./store";

const openingMoves = 10;
const endgameMaterial = 20;
export const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
type Observation = Pick<
  Evidence,
  "phase" | "choices" | "recapture" | "materialGap" | "elapsedMs"
> & { ply: number };
type Adjustment = Omit<State, "samples"> & {
  ply: number;
  previous: number;
  reason: string;
  serious: boolean;
};
export type Decision = Selection & {
  ply: number;
  target: number;
  depth: number;
  skill: number;
  multiPV: number;
  searchedDepth: number;
  lines: Candidate[];
  seed: number;
  moveTimeMs: number;
  waiting: boolean;
};
export type Inference =
  | { status: "waiting" | "pending" | "ineligible" | "ended" }
  | { status: "fallback"; elapsed: number }
  | {
      status: "ready";
      rating: number;
      confidence: number;
      radius: number;
      model_version: string;
      latency_ms: number;
      elapsed: number;
    };

export type Session = {
  personality?: Personality;
  inference?: Inference;
  prior?: number;
  state: State;
  seed: number;
  start: number;
  pending: Observation[];
  changes: Adjustment[];
  replies: Decision[];
};

export function startSession(
  opponent: Opponent | null,
  position: Position,
): Session | null {
  if (!opponent?.adaptive) return null;
  const start = presets[opponent.level].start;
  return {
    start,
    personality: opponent.personality ?? "Balanced",
    prior: opponent.prior,
    inference: opponent.assist
      ? {
          status:
            position.history.length || position.startingFen !== DEFAULT_POSITION
              ? "ineligible"
              : "waiting",
        }
      : undefined,
    state: initial(start),
    seed: Math.floor(Math.random() * 2 ** 32),
    pending: [],
    changes: [],
    replies: [],
  };
}

export function gamePhase(nonPawn: number, moveNumber: number) {
  return nonPawn <= endgameMaterial
    ? "endgame"
    : moveNumber <= openingMoves
      ? "opening"
      : "middlegame";
}

export function observe(
  session: Session,
  before: Position,
  after: Position,
  elapsedMs: number,
): Session {
  const last = after.history.at(-1)!;
  const gap = before.pieces.reduce(
    (sum, p) => sum + values[p.type] * (p.color === "w" ? 1 : -1),
    0,
  );
  const previous = before.history.at(-1);
  const nonPawn = before.pieces.reduce(
    (sum, p) => sum + (p.type === "p" ? 0 : values[p.type]),
    0,
  );
  const observation: Observation = {
    phase: gamePhase(nonPawn, last.number),
    ply: after.history.length,
    choices: before.legal.length,
    recapture:
      previous?.to === last.to &&
      previous.san.includes("x") &&
      last.san.includes("x"),
    materialGap: Math.abs(gap),
    elapsedMs,
  };
  return { ...session, pending: [...session.pending, observation] };
}

// Analysis can finish out of order, particularly after an import or a retry.
export function applyReports(
  session: Session | null,
  analysis: AnalysisState,
): Session | null {
  if (!session) return null;
  let next = session;
  for (const observation of session.pending) {
    const report = analysis.reports.get(observation.ply);
    if (!report) break;
    const reliability =
      report.confidence === "Low"
        ? "low"
        : report.confidence === "Moderate"
          ? "moderate"
          : "high";
    const prediction = next.inference;
    const { state, reason } = update(
      next.state,
      {
        ...observation,
        cpLoss: report.cp,
        chanceChange: report.change,
        grade: report.grade,
        reliability,
        tactical: report.motifs.length > 0,
      },
      undefined,
      observation.ply > 20 && prediction?.status === "ready"
        ? { ...prediction, prior: next.prior }
        : undefined,
    );
    const serious =
      reliability !== "low" &&
      (report.grade === "Blunder" || report.grade === "Missed mate");
    const change = {
      ply: observation.ply,
      previous: next.state.target,
      target: state.target,
      performance: state.performance,
      confidence: state.confidence,
      reason,
      serious,
    };
    next = {
      ...next,
      state,
      changes: [...next.changes, change],
      pending: next.pending.slice(1),
    };
  }
  return next;
}

export function selectReply(
  session: Session,
  position: Position,
  result: SearchResult,
  moveTimeMs: number,
): Decision {
  const legal = new Map(position.legal.map((m) => [toUci(m), m]));
  const lines: Candidate[] = [];
  for (const pv of result.variations) {
    const move = pv.moves[0];
    const play = move && legal.get(move);
    if (!play || !move) continue;
    lines.push({
      move,
      score: pv.score,
      depth: pv.depth,
      rank: pv.rank,
      draws: permitsDraw(position, play),
    });
  }
  const ply = position.history.length + 1;
  const seed = (session.seed + ply) >>> 0;
  const last = session.changes.at(-1);
  const target = session.state.target;
  const selection = choose(
    lines,
    {
      target,
      seed,
      inCheck: position.check,
      seriousError: last?.ply === ply - 1 && last.serious,
    },
    personalities[session.personality ?? "Balanced"],
  );
  return {
    ...selection,
    lines,
    ply,
    target,
    seed,
    ...settings(target),
    searchedDepth: lines.find((l) => l.move === selection.move)!.depth,
    moveTimeMs,
    waiting: session.pending.length > 0,
  };
}
