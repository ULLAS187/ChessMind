import {
  Chess,
  validateFen,
  type Color,
  type Square,
  type Move,
} from "chess.js";
export {
  DEFAULT_POSITION,
  SQUARES,
  type Square,
  type Color,
  type PieceSymbol,
} from "chess.js";

export type Promotion = "q" | "r" | "b" | "n";
export type Play = { from: Square; to: Square; promotion?: Promotion };
export type Score = "1-0" | "0-1" | "1/2-1/2";
type Outcome = { score: Score; reason: string };
export const side = (color: Color) => (color === "w" ? "White" : "Black");
const winAgainst = (color: Color) => (color === "w" ? "0-1" : "1-0");
const draw = (reason: string): Outcome => ({ score: "1/2-1/2", reason });

function position(input: string) {
  const fen = input.trim();
  if (
    !validateFen(fen).ok ||
    !/^[\w/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d+ [1-9]\d*$/.test(fen)
  )
    throw Error("Invalid FEN. Provide all six fields.");
  const board = new Chess(fen);
  const inactive = board.turn() === "w" ? "b" : "w";
  const king = board.findPiece({ type: "k", color: inactive })[0];
  if (!king || board.isAttacked(king, board.turn()))
    throw Error("The side that just moved cannot be in check.");
  const [, , rights, ep, halfmove, fullmove] = fen.split(" ");
  if (
    !Number.isSafeInteger(Number(halfmove)) ||
    !Number.isSafeInteger(Number(fullmove))
  )
    throw Error("Invalid FEN move counters.");
  for (const color of ["w", "b"] as const) {
    const rank = color === "w" ? "1" : "8";
    for (const flank of ["k", "q"]) {
      if (!rights?.includes(color === "w" ? flank.toUpperCase() : flank))
        continue;
      const rook = board.get(`${flank === "k" ? "h" : "a"}${rank}`);
      const home = board.get(`e${rank}`);
      if (
        rook?.type !== "r" ||
        rook.color !== color ||
        home?.type !== "k" ||
        home.color !== color
      )
        throw Error(
          "Castling rights require a king and rook on their home squares.",
        );
    }
  }
  if (ep && ep !== "-") {
    const pawn = board.get((ep[0] + (inactive === "w" ? "4" : "5")) as Square);
    if (
      pawn?.type !== "p" ||
      pawn.color !== inactive ||
      Number(halfmove) !== 0 ||
      board.get((ep[0] + (inactive === "w" ? "2" : "7")) as Square) ||
      board.get(ep as Square)
    )
      throw Error("Invalid en passant square.");
  }
  return board;
}

// Ignore move counters. chess.js omits en passant targets without a legal capture.
function repetitionKey(fen: string) {
  return fen.split(" ").slice(0, 4).join(" ");
}

function declaredClaim(
  legal: Move[],
  repetitions: ReadonlyMap<string, number>,
) {
  // A player can declare a qualifying move before making it.
  for (const move of legal) {
    if ((repetitions.get(repetitionKey(move.after)) ?? 0) >= 2)
      return "Threefold repetition with " + move.san;
    if (Number(move.after.split(" ")[4]) >= 100)
      return "50-move rule with " + move.san;
  }
  return null;
}

export function toUci(move: Play) {
  return move.from + move.to + (move.promotion ?? "");
}

function record(move: Move) {
  return {
    from: move.from,
    to: move.to,
    piece: move.piece,
    san: move.san,
    uci: move.lan,
    before: move.before,
    after: move.after,
    color: move.color,
    number: Number(move.before.split(" ")[5]),
  };
}

export class Game {
  private board: Chess;
  private readonly startingFen: string;
  private moves: ReturnType<typeof record>[] = [];
  private outcome: Outcome | null = null;
  private boardOutcome: Outcome | null = null;
  private repetitions = new Map<string, number>();
  private count = 0;

  constructor(fen?: string) {
    this.board = fen === undefined ? new Chess() : position(fen);
    this.startingFen = this.board.fen();
    this.adjudicate();
  }

  static fromPgn(input: string) {
    if (!input.trim() || input.length > 100000)
      throw Error("Paste one PGN up to 100,000 characters.");
    const parsed = new Chess();
    parsed.loadPgn(input.trim());
    const headers = parsed.getHeaders();
    const moves = parsed.history({ verbose: true });
    if (!moves.length && !input.includes("[") && input.trim() !== "*")
      throw Error("Missing PGN moves.");
    const game = new Game(headers.FEN ?? moves[0]?.before ?? parsed.fen());
    for (const move of moves)
      game.play({
        from: move.from,
        to: move.to,
        promotion: move.promotion as Promotion | undefined,
      });
    const score = headers.Result;
    const declared = input.match(/^\[Result\s+"([^"]+)"\]/m)?.[1];
    if (declared && declared !== score) throw Error("Conflicting PGN results.");
    if (score && score !== "*") {
      if (score !== "1-0" && score !== "0-1" && score !== "1/2-1/2")
        throw Error("Invalid game result.");
      if (game.outcome && game.outcome.score !== score)
        throw Error("Result conflicts with board.");
      game.outcome ??= { score, reason: "Imported result" };
    }
    game.board = parsed;
    return game;
  }

  private adjudicate() {
    const b = this.board;
    const key = repetitionKey(b.fen());
    this.count = (this.repetitions.get(key) ?? 0) + 1;
    this.repetitions.set(key, this.count);
    if (b.isCheckmate())
      this.outcome = { score: winAgainst(b.turn()), reason: "Checkmate" };
    else if (b.isStalemate()) this.outcome = draw("Stalemate");
    else if (b.isInsufficientMaterial())
      this.outcome = draw("Insufficient material");
    else if (this.count >= 5) this.outcome = draw("Fivefold repetition");
    else if (Number(b.fen().split(" ")[4]) >= 150)
      this.outcome = draw("75-move rule");
    this.boardOutcome = this.outcome;
  }

  private claim(legal: Move[]) {
    if (this.count >= 3) return "Threefold repetition";
    if (this.board.isDrawByFiftyMoves()) return "50-move rule";
    return declaredClaim(legal, this.repetitions);
  }

  snapshot() {
    const b = this.board;
    const legal = this.outcome ? [] : b.moves({ verbose: true });
    return {
      fen: b.fen(),
      startingFen: this.startingFen,
      turn: b.turn(),
      check: b.inCheck(),
      outcome: this.outcome,
      boardOutcome: this.boardOutcome,
      claim: this.outcome ? null : this.claim(legal),
      history: [...this.moves],
      pieces: b
        .board()
        .flat()
        .filter((p) => p !== null),
      legal: legal.map(({ from, to, promotion }): Play => ({
        from,
        to,
        promotion: promotion as Promotion | undefined,
      })),
    };
  }

  play(move: Play) {
    if (this.outcome) throw Error("Game over.");
    const played = this.board.move(move);
    this.moves.push(record(played));
    this.adjudicate();
  }

  finish(action: "resign" | "agree" | "claim") {
    if (this.outcome) throw Error("Game over.");
    const claim =
      action === "claim"
        ? this.claim(this.board.moves({ verbose: true }))
        : null;
    if (action === "claim" && !claim) throw Error("No draw claim available.");
    this.outcome =
      action === "resign"
        ? { score: winAgainst(this.board.turn()), reason: "Resignation" }
        : draw(action === "claim" && claim ? claim : "Draw by agreement");
  }

  pgn() {
    this.board.setHeader("Result", this.outcome?.score ?? "*");
    return this.board.pgn();
  }
}
export type Position = ReturnType<Game["snapshot"]>;

// Resolve principal variations against the exact position where the move was legal.
export function moveFacts(fen: string, uci: string) {
  const board = new Chess(fen);
  const legal = board.moves({ verbose: true });
  const move = legal.find((candidate) => candidate.lan === uci);
  if (!move) throw Error("Illegal analysis move");
  board.move(move);
  const motifs: string[] = [];
  const defender = board.turn();
  const king = board.findPiece({ type: "k", color: defender })[0];
  if (board.isCheckmate()) motifs.push("Checkmate");
  else if (king && board.attackers(king, move.color).length >= 2)
    motifs.push("Double check");
  else if (board.inCheck()) motifs.push("Check");
  if (move.isEnPassant()) motifs.push("En passant");
  if (move.isPromotion()) motifs.push("Promotion");
  if (board.get(move.to)?.type === "n") {
    const targets = board
      .board()
      .flat()
      .filter(
        (p) =>
          p &&
          p.color === defender &&
          ["k", "q", "r"].includes(p.type) &&
          board.attackers(p.square, move.color).includes(move.to),
      );
    if (targets.length >= 2) motifs.push("Knight fork");
  }
  return {
    uci,
    from: move.from,
    to: move.to,
    san: move.san,
    motifs,
    forced: legal.length === 1,
  };
}

// Avoid giving away a draw when choosing between otherwise close replies.
export function permitsDraw(position: Position, move: Play) {
  const board = new Chess(position.fen);
  const played = board.move(move);
  if (board.isCheckmate()) return false;
  if (board.isDraw()) return true;
  const repetitions = new Map([[repetitionKey(position.startingFen), 1]]);
  let repeated = false;
  for (const previous of position.history) {
    const key = repetitionKey(previous.after);
    const count = (repetitions.get(key) ?? 0) + 1;
    repetitions.set(key, count);
    if (count >= 2) repeated = true;
  }
  if ((repetitions.get(repetitionKey(played.after)) ?? 0) >= 2) return true;
  // A reply changes the side to move, so it cannot repeat played.after.
  if (!repeated && Number(played.after.split(" ")[4]) < 99) return false;
  return declaredClaim(board.moves({ verbose: true }), repetitions) !== null;
}
