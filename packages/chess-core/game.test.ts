import { describe, expect, it } from "vitest";
import { Game, permitsDraw, type Square } from "./index";

function line(game: Game, moves: string) {
  for (const uci of moves.split(" "))
    game.play({ from: uci.slice(0, 2) as Square, to: uci.slice(2) as Square });
  return game;
}
describe("legal play", () => {
  it("rejects illegal moves atomically and records SAN, UCI and turn", () => {
    const game = new Game();
    const start = game.snapshot();
    expect(start.legal).toHaveLength(20);
    expect(() => line(game, "e2e5")).toThrow();
    expect(game.snapshot()).toEqual(start);
    line(game, "e2e4 c7c5 g1f3");
    expect(game.snapshot().history.at(-1)).toMatchObject({
      uci: "g1f3",
      san: "Nf3",
      number: 2,
      color: "w",
    });
    expect(game.snapshot().turn).toBe("b");
  });
  it("castles on either side and disallows crossing check", () => {
    const game = new Game("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    line(game, "e1g1 e8c8");
    expect(game.snapshot().fen).toMatch(/^2kr3r.*R4RK1 w -/);
    expect(() =>
      line(new Game("4kr2/8/8/8/8/8/8/4K2R w K - 0 1"), "e1g1"),
    ).toThrow();
  });
  it("removes the captured pawn en passant and expires the right", () => {
    const start = "e2e4 a7a6 e4e5 d7d5";
    const game = line(new Game(), start);
    line(game, "e5d6");
    expect(game.snapshot().pieces.some((p) => p.square === "d5")).toBe(false);
    expect(() => line(new Game(), start + " h2h3 h7h6 e5d6")).toThrow();
  });
  it.each(["q", "r", "b", "n"] as const)(
    "requires explicit promotion to %s",
    (promotion) => {
      const game = new Game("7k/P7/8/8/8/8/8/7K w - - 0 1");
      expect(() => line(game, "a7a8")).toThrow();
      game.play({ from: "a7", to: "a8", promotion });
      expect(game.snapshot().history[0]?.uci).toBe("a7a8" + promotion);
      expect(game.snapshot().pieces.find((p) => p.square === "a8")?.type).toBe(
        promotion,
      );
    },
  );
  it("forces replies to check, ends at mate and rejects further moves", () => {
    const checked = new Game("4k3/8/8/8/8/8/P3r3/4K3 w - - 0 1");
    expect(checked.snapshot().check).toBe(true);
    expect(() => line(checked, "a2a4")).toThrow();
    const game = line(new Game(), "f2f3 e7e5 g2g4 d8h4");
    expect(game.snapshot().outcome).toEqual({
      score: "0-1",
      reason: "Checkmate",
    });
    expect(() => line(game, "a2a3")).toThrow();
    expect(Game.fromPgn(game.pgn()).snapshot()).toEqual(game.snapshot());
  });
});
describe("results", () => {
  it.each([
    ["7k/5K2/6Q1/8/8/8/8/8 b - - 0 1", "Stalemate"],
    ["7k/8/8/8/8/8/8/K7 b - - 0 1", "Insufficient material"],
    ["7k/8/8/8/8/8/8/KR6 b - - 150 76", "75-move rule"],
  ])("detects %s", (fen, reason) =>
    expect(new Game(fen).snapshot().outcome).toEqual({
      reason,
      score: "1/2-1/2",
    }),
  );
  it("allows a claim after 50 moves without pawn moves or captures", () => {
    const game = new Game("7k/8/8/8/8/8/8/KR6 b - - 100 51");
    game.finish("claim");
    expect(game.snapshot().outcome?.reason).toBe("50-move rule");
  });
  it("tracks repetition through PGN import and enforces fivefold", () => {
    const cycle = "g1f3 g8f6 f3g1 f6g8";
    const game = line(line(new Game(), cycle), cycle);
    const copy = Game.fromPgn(game.pgn());
    copy.finish("claim");
    expect(copy.snapshot().outcome?.reason).toBe("Threefold repetition");
    expect(line(line(game, cycle), cycle).snapshot().outcome?.reason).toBe(
      "Fivefold repetition",
    );
  });
  it("protects finished games and preserves agreed results", () => {
    const game = new Game();
    expect(() => game.finish("claim")).toThrow();
    game.finish("agree");
    expect(() => game.finish("resign")).toThrow();
    expect(Game.fromPgn(game.pgn()).snapshot().outcome?.score).toBe("1/2-1/2");
  });
});
describe("import and export", () => {
  it("preserves nonstandard starting position, move numbering and resignation", () => {
    const game = line(new Game("7k/8/8/8/8/8/8/KR6 b - - 0 21"), "h8h7");
    game.finish("resign");
    const copy = Game.fromPgn(game.pgn()).snapshot();
    expect(copy.fen).toBe(game.snapshot().fen);
    expect(copy.history[0]).toMatchObject({
      color: "b",
      number: 21,
      san: "Kh7",
    });
    expect(copy.outcome?.score).toBe("0-1");
  });
  it.each([
    "",
    "broken",
    "8/8/8/8/8/8/8/8 w - - 0 1",
    "7k/8/8/8/8/8/8/K7 w K - 0 1",
    "7k/6K1/8/8/8/8/8/8 w - - 0 1",
  ])("rejects invalid FEN %s", (fen) => expect(() => new Game(fen)).toThrow());
  it.each([
    "",
    "bad pgn",
    "1. e4 e5 2. Ke4",
    "1. f3 e5 2. g4 Qh4# 1-0",
    "1. -- e5",
  ])("rejects invalid PGN %s", (pgn) =>
    expect(() => Game.fromPgn(pgn)).toThrow(),
  );
});

it("supports declaring a move for threefold repetition without playing it", () => {
  const game = line(new Game(), "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1");
  const before = game.snapshot();
  expect(before.claim).toBe("Threefold repetition with Ng8");
  game.finish("claim");
  expect(game.snapshot().fen).toBe(before.fen);
  expect(game.snapshot().outcome?.score).toBe("1/2-1/2");
});

it("rejects mismatched result markers", () => {
  expect(() => Game.fromPgn('[Result "0-1"]\n\n1. e4 1-0')).toThrow();
});

it("detects draw concessions including repetition without changing the game", () => {
  const game = line(new Game(), "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1");
  const position = game.snapshot();
  expect(permitsDraw(position, { from: "f6", to: "g8" })).toBe(true);
  expect(permitsDraw(position, { from: "f6", to: "e4" })).toBe(false);
  expect(game.snapshot()).toEqual(position);
  const queen = new Game("7k/5K2/8/6Q1/8/8/8/8 w - - 0 1");
  expect(permitsDraw(queen.snapshot(), { from: "g5", to: "g6" })).toBe(true);
  expect(
    permitsDraw(line(new Game(), "f2f3 e7e5 g2g4").snapshot(), {
      from: "d8",
      to: "h4",
    }),
  ).toBe(false);
});

it("flags adaptive alternatives that let the opponent declare a draw", () => {
  const game = line(new Game(), "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6");
  expect(permitsDraw(game.snapshot(), { from: "f3", to: "g1" })).toBe(true);
  line(game, "f3g1");
  expect(game.snapshot().claim).toBe("Threefold repetition with Ng8");
  const rook = new Game("7k/8/8/8/8/8/8/KR6 w - - 98 50");
  expect(permitsDraw(rook.snapshot(), { from: "b1", to: "b2" })).toBe(true);
  line(rook, "b1b2");
  expect(rook.snapshot().claim).toMatch(/50-move rule with/);
});

it.each([
  "7k/3n4/8/3pP3/8/8/8/K7 w - d6 0 2",
  "7k/8/8/3pP3/8/8/8/K7 w - d6 1 2",
  "7k/8/8/8/8/8/8/KR6 w - - 0 9007199254740992",
])("rejects inconsistent FEN metadata %s", (fen) => {
  expect(() => new Game(fen)).toThrow();
});
