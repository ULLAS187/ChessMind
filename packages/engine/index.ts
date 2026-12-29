export type Search = {
  /** Starting FEN, followed by the actual game history for repetition detection. */
  fen: string;
  moves?: readonly string[];
  skill: number;
  multiPV: number;
  moveTimeMs: number;
  depth?: number;
  independent?: boolean;
};

export type Variation = {
  rank: number;
  depth: number;
  score: { unit: "cp" | "mate"; value: number };
  moves: string[];
};
export type SearchResult = { bestMove: string | null; variations: Variation[] };
export interface Engine {
  initialize(): Promise<void>;
  search(request: Search): Promise<SearchResult>;
  cancel(): void;
}

export type Transport = Pick<
  Worker,
  "postMessage" | "terminate" | "onmessage" | "onerror" | "onmessageerror"
>;
const uciMove = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function commands({
  fen,
  moves = [],
  skill,
  multiPV,
  moveTimeMs,
  depth,
  independent,
}: Search) {
  for (const [value, min, max] of [
    [skill, 0, 20],
    [multiPV, 1, 32],
    [moveTimeMs, 1, 30000],
    [depth ?? 1, 1, 128],
  ] as const) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw RangeError("Invalid search limits");
  }
  if (
    !/^[prnbqkPRNBQK1-8/]+ [wb] [-KQkq]+ (?:-|[a-h][36]) \d+ \d+$/.test(fen) ||
    moves.some((move) => !uciMove.test(move))
  )
    throw Error("Invalid UCI position");
  return [
    ...(independent ? ["setoption name Hash value 1", "ucinewgame"] : []),
    "setoption name Skill Level value " + skill,
    "setoption name MultiPV value " + multiPV,
    "position fen " + fen + (moves.length ? " moves " + moves.join(" ") : ""),
    "go movetime " + moveTimeMs + (depth ? " depth " + depth : ""),
  ];
}

function variation(line: string): Variation | undefined {
  // Bounds from an unfinished search are not exact scores.
  if (/^info\s+string\b|\b(?:lowerbound|upperbound)\b/.test(line)) return;
  const depth = Number(line.match(/\bdepth (\d+)(?=\s|$)/)?.[1]);
  const rank = /\bmultipv\b/.test(line)
    ? Number(line.match(/\bmultipv (\d+)(?=\s|$)/)?.[1])
    : 1;
  const score = line.match(/\bscore (cp|mate) (-?\d+)(?=\s|$)/);
  const moves = line.split(" pv ")[1]?.trim().split(/\s+/);
  if (
    !Number.isSafeInteger(depth) ||
    depth < 1 ||
    !score ||
    !Number.isSafeInteger(Number(score[2])) ||
    !moves?.every((m) => uciMove.test(m))
  )
    return;
  return {
    rank,
    depth,
    score: { unit: score[1] === "cp" ? "cp" : "mate", value: Number(score[2]) },
    moves,
  };
}

/** One isolated worker per game. Only one UCI transaction may be active. */
export class UciEngine implements Engine {
  private worker?: Transport;
  private pending?: {
    reject: (error: Error) => void;
    receive: (line: string) => void;
  };
  private ready = false;
  constructor(
    private readonly create: () => Transport,
    private readonly timeoutMs = 10000,
  ) {}

  async initialize() {
    if (this.pending) throw Error("Engine busy");
    if (this.ready) return;
    const worker = this.create();
    this.worker = worker;
    worker.onmessage = ({ data }) => {
      if (this.worker !== worker) return;
      for (const line of String(data).split(/\r?\n/))
        this.pending?.receive(line.trim());
    };
    worker.onerror = worker.onmessageerror = () => {
      if (this.worker === worker)
        this.shutdown(Error("Stockfish worker failed"));
    };
    let waitingForReady = false;
    await this.exchange<void>(["uci"], this.timeoutMs, (line, done) => {
      if (!waitingForReady && line === "uciok") {
        waitingForReady = true;
        worker.postMessage("ucinewgame");
        worker.postMessage("isready");
      } else if (waitingForReady && line === "readyok") {
        this.ready = true;
        done();
      }
    });
  }

  async search(request: Search) {
    if (!this.ready) throw Error("Engine not ready");
    const lines = new Map<number, Variation>();
    return this.exchange<SearchResult>(
      commands(request),
      this.timeoutMs + request.moveTimeMs,
      (line, done) => {
        if (line.startsWith("info ")) {
          const pv = variation(line);
          if (pv && pv.rank >= 1 && pv.rank <= request.multiPV)
            lines.set(pv.rank, pv);
        } else if (/^bestmove(?:\s|$)/.test(line)) {
          const move = line.split(/\s+/)[1];
          const none = move === "(none)" || move === "0000";
          if (!move || (!none && !uciMove.test(move)))
            throw Error("Invalid engine response");
          done({
            bestMove: none ? null : move,
            variations: [...lines.values()].sort((a, b) => a.rank - b.rank),
          });
        }
      },
    );
  }

  private exchange<T>(
    messages: string[],
    timeout: number,
    receive: (line: string, done: (value: T) => void) => void,
  ) {
    const worker = this.worker;
    if (!worker || this.pending) throw Error("Engine unavailable or busy");
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => this.shutdown(Error("Stockfish timed out")),
        timeout,
      );
      const done = (value: T) => {
        clearTimeout(timer);
        this.pending = undefined;
        resolve(value);
      };
      this.pending = {
        reject(error) {
          clearTimeout(timer);
          reject(error);
        },
        receive: (line) => {
          try {
            receive(line, done);
          } catch {
            this.shutdown(Error("Invalid UCI response"));
          }
        },
      };
      try {
        for (const message of messages) worker.postMessage(message);
      } catch {
        this.shutdown(Error("Worker communication failed"));
      }
    });
  }

  private shutdown(error: Error) {
    const worker = this.worker;
    this.worker = undefined;
    this.ready = false;
    this.pending?.reject(error);
    this.pending = undefined;
    worker?.terminate();
  }

  cancel() {
    // UCI has no request identifiers. Termination also interrupts synchronous WASM.
    this.shutdown(new DOMException("Search cancelled", "AbortError"));
  }
}
