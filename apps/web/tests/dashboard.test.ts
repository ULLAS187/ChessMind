import { expect, it } from "vitest";
import { archive } from "./archive";
import {
  exercises,
  replay,
  weaknesses,
  parseArchive,
} from "../app/dashboard/history";
import { series } from "../app/dashboard/trends";
it("keeps estimates separate and only reports supported patterns", () => {
  const data = archive();
  expect(series(data.profile).map((s) => s.points.map((p) => p.value))).toEqual(
    [[1450, 1480], [1570], [75]],
  );
  data.profile.piece.p!.recurring = null;
  expect(weaknesses(data.profile).map((x) => x.name)).toEqual([
    "Reply: Checkmate",
    "opening",
  ]);
  expect(() => parseArchive({ ...data, games: [] })).not.toThrow();
});
it("requires legal alternatives and reliable personal errors", () => {
  const data = archive();
  const game = data.games[0]!.game;
  expect(replay(game)[2]?.alternative?.san).toBe("e4");
  expect(exercises(data.games)).toHaveLength(1);
  game.imported = 3;
  expect(exercises(data.games)).toEqual([]);
  game.imported = 0;
  game.player = "b";
  expect(exercises(data.games)).toEqual([]);
  game.player = "w";
  const a = game.moves[2]!.analysis;
  a.confidence = "Low";
  expect(exercises(data.games)).toEqual([]);
  a.alternative = "a1a8";
  expect(() => replay(game)).toThrow();
  a.alternative = null;
  game.moves[1]!.san = "d5";
  expect(() => replay(game)).toThrow();
});
it("validates a promotion from a custom position", () => {
  const game = archive().games[0]!.game;
  game.starting_fen = "7k/P7/8/8/8/8/8/7K w - - 0 1";
  game.result = "1/2-1/2";
  game.moves = [{ ...game.moves[0]!, uci: "a7a8n", san: "a8=N" }];
  expect(replay(game)[0]?.after).toMatch(/^N6k/);
});
