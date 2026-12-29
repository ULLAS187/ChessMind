import {
  DEFAULT_POSITION,
  Game,
  toUci,
  type Color,
  type Position,
} from "@chessmind/chess-core";
import type { Engine } from "@chessmind/engine";
import type { Inference } from "./adaptive";
import type { createMatch } from "./store";
import { createStockfish } from "./worker";

const depth = 5;
const deadlineMs = 5000;
type Estimate = Omit<
  Extract<Inference, { status: "ready" }>,
  "status" | "elapsed"
>;
function valid(value: unknown): value is Estimate {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const within = (n: unknown, min: number, max: number) =>
    typeof n === "number" && n >= min && n <= max;
  return (
    v.model_version === "linear-v1-d8f20d616113" &&
    within(v.rating, 100, 4000) &&
    within(v.radius, 1, 4000) &&
    within(v.confidence, 0, 1) &&
    within(v.latency_ms, 0, deadlineMs)
  );
}

// Match opening-v1. Live grades use different search limits and cannot substitute.
export async function openingFeatures(
  engine: Engine,
  position: Position,
  side: Color,
) {
  const moves = position.history.slice(0, 20).map((m) => m.uci);
  if (position.startingFen !== DEFAULT_POSITION || moves.length !== 20)
    throw Error("Missing opening");
  const game = new Game();
  const losses: number[] = [];
  const developed = new Set<string>();
  let best = 0,
    choices = 0,
    captures = 0,
    checks = 0,
    castled = 0;
  async function score(board: Position) {
    const result = await engine.search({
      fen: DEFAULT_POSITION,
      moves: moves.slice(0, board.history.length),
      skill: 20,
      multiPV: 1,
      depth,
      moveTimeMs: 1000,
      independent: true,
    });
    const line = result.variations.find((l) => l.rank === 1);
    const move = line?.moves[0];
    if (
      !line ||
      line.depth !== depth ||
      !move ||
      !board.legal.some((m) => toUci(m) === move)
    )
      throw Error("Incomplete opening analysis");
    const { unit, value } = line.score;
    const cp =
      unit === "cp" ? value : Math.sign(value) * (10000 - Math.abs(value));
    return { move, cp: board.turn === side ? cp : -cp };
  }
  await engine.initialize();
  for (const uci of moves) {
    const board = game.snapshot();
    const move = board.legal.find((m) => toUci(m) === uci);
    if (!move) throw Error("Illegal opening");
    game.play(move);
    if (board.turn !== side) continue;
    const san = position.history[board.history.length]!.san;
    if (/^[NB]/.test(san) && move.from[1] === (side === "w" ? "1" : "8"))
      developed.add(move.from);
    if (san.startsWith("O-O")) castled++;
    if (board.legal.length === 1) continue;
    choices += board.legal.length;
    if (san.includes("x")) captures++;
    if (/[+#]$/.test(san)) checks++;
    const before = await score(board);
    if (before.move === uci) {
      best++;
      losses.push(0);
    } else
      losses.push(
        Math.min(
          500,
          Math.max(0, before.cp - (await score(game.snapshot())).cp),
        ),
      );
  }
  const n = losses.length;
  const mean = losses.reduce((a, b) => a + b, 0) / n;
  return {
    mean_loss: mean,
    loss_sd: Math.sqrt(losses.reduce((a, x) => a + (x - mean) ** 2, 0) / n),
    best_rate: best / n,
    mistake_rate: losses.filter((x) => x > 75).length / n,
    blunder_rate: losses.filter((x) => x > 175).length / n,
    mean_choices: choices / n,
    capture_rate: captures / n,
    check_rate: checks / n,
    development: developed.size,
    castled,
  };
}

export function connectInference(
  store: ReturnType<typeof createMatch>,
  factory: () => Engine = createStockfish,
  request: typeof fetch = fetch,
) {
  const { gameId, opponent, session } = store.getState();
  if (
    !opponent?.assist ||
    !session?.inference ||
    !["waiting", "pending"].includes(session.inference.status)
  )
    return;
  const controller = new AbortController();
  let engine: Engine | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  const stop = store.subscribe(check);
  function disconnect() {
    stop();
    clearTimeout(timer);
    controller.abort();
    engine?.cancel();
    engine = undefined;
  }
  function publish(inference: Inference) {
    if (controller.signal.aborted || store.getState().gameId !== gameId) return;
    store.setState((s) => ({
      session: s.session ? { ...s.session, inference } : null,
    }));
  }
  async function run(position: Position, human: Color) {
    const start = performance.now();
    const elapsed = () => performance.now() - start;
    const fallback = () => {
      publish({ status: "fallback", elapsed: elapsed() });
      disconnect();
    };
    timer = setTimeout(fallback, deadlineMs);
    publish({ status: "pending" });
    try {
      engine = factory();
      const features = await openingFeatures(engine, position, human);
      if (controller.signal.aborted) return;
      engine.cancel();
      engine = undefined;
      const response = await request("/api/inference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ schema_version: "opening-v1", depth, features }),
      });
      if (!response.ok) throw Error("Inference unavailable");
      const prediction: unknown = await response.json();
      if (!valid(prediction)) throw Error("Invalid prediction");
      publish({ ...prediction, status: "ready", elapsed: elapsed() });
      disconnect();
    } catch {
      fallback();
    }
  }
  function check() {
    const state = store.getState();
    if (state.gameId !== gameId || state.position.outcome) {
      if (
        state.gameId === gameId &&
        state.session?.inference?.status === "pending"
      ) {
        disconnect();
        store.setState((s) => ({
          session: s.session
            ? { ...s.session, inference: { status: "ended" } }
            : null,
        }));
        return;
      }
      disconnect();
      return;
    }
    if (!started && state.position.history.length >= 20 && state.opponent) {
      started = true;
      void run(state.position, state.opponent.human);
    }
  }
  check();
  return disconnect;
}
