import { expect, it } from "vitest";
import { Game, toUci } from "./index";

// Moving the e5 pawn would expose the white king to the e8 rook.
it("rejects a pinned en passant capture but permits the unpinned twin", () => {
  for (const rook of [true, false]) {
    const game = new Game(
      (rook ? "k3r3" : "k7") + "/8/8/3pP3/8/8/8/4K3 w - d6 0 2",
    );
    expect(game.snapshot().legal.map(toUci).includes("e5d6")).toBe(!rook);
  }
});
it("forbids castling through attack while preserving the other flank", () => {
  const legal = new Game("1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1")
    .snapshot()
    .legal.map(toUci);
  expect(legal).toContain("e1c1");
  expect(legal).not.toContain("e1g1");
});
it("checkmate takes precedence when a quiet move reaches 150 halfmoves", () => {
  const game = new Game("7k/8/5KQ1/8/8/8/8/8 w - - 149 75");
  game.play({ from: "g6", to: "g7" });
  expect(game.snapshot().outcome).toEqual({
    score: "1-0",
    reason: "Checkmate",
  });
});
