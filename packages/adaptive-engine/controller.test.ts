import { describe, it, expect } from "vitest";
import {
  initial,
  update,
  settings,
  defaults,
  personalities,
  choose,
  seeded,
  type Evidence,
  type Candidate,
} from "./index";

const strong: Evidence = {
  cpLoss: 0,
  chanceChange: 0,
  choices: 32,
  grade: "Best",
  reliability: "high",
  phase: "middlegame",
  recapture: false,
  tactical: false,
  materialGap: 0,
};
const weak: Evidence = {
  ...strong,
  cpLoss: 275,
  chanceChange: -45,
  grade: "Blunder",
};
const start = initial(10);
function run(sequence: Evidence[]) {
  return sequence.reduce((state, e) => {
    const next = update(state, e).state;
    expect(Math.abs(next.target - state.target)).toBeLessThanOrEqual(
      defaults.maxStep + 1e-10,
    );
    expect(next.confidence).toBeGreaterThanOrEqual(0);
    expect(next.confidence).toBeLessThanOrEqual(1);
    return next;
  }, start);
}

describe("performance", () => {
  it("limits isolated errors and successes", () => {
    expect(run([weak]).target).toBeGreaterThan(9);
    expect(run([strong]).target).toBeLessThan(10.5);
    expect(run([{ ...strong, grade: "Inaccuracy", cpLoss: 56 }]).target).toBe(
      10,
    );
  });
  it("caps sustained trends and forgets old evidence", () => {
    const high = run(Array(60).fill(strong));
    expect(high.target).toBe(20);
    expect(run(Array(60).fill(weak)).target).toBe(0);
    const changed = run([...Array(10).fill(weak), ...Array(8).fill(strong)]);
    expect(changed.samples).toHaveLength(8);
    expect(changed.performance).toBe(1);
    expect(settings(0).depth).toBeLessThan(settings(20).depth);
  });
  it("holds forced moves and discounts simple moves", () => {
    expect(update(start, { ...strong, choices: 1 }).state).toBe(start);
    expect(update(start, { ...weak, grade: "Facing mate" }).state).toBe(start);
    const normal = run([strong]);
    for (const evidence of [
      { ...strong, choices: 2 },
      { ...strong, recapture: true },
      { ...strong, elapsedMs: 130000 },
      { ...strong, materialGap: 9 },
      { ...strong, reliability: "low" as const },
      { ...strong, phase: "opening" as const },
    ]) {
      const state = run([evidence]);
      expect(state.target).toBeLessThan(normal.target);
      expect(state.confidence).toBeLessThan(normal.confidence);
    }
  });
  it("penalizes inconsistent evidence and honors configuration", () => {
    expect(run([weak, strong, weak, strong]).confidence).toBeLessThan(
      run([strong, strong, strong, strong]).confidence,
    );
    expect(
      update(start, weak, { ...defaults, maxStep: 0.1 }).state.target,
    ).toBeCloseTo(9.9);
    expect(() => initial(NaN)).toThrow();
  });
  it("keeps a seeded sequence reproducible through 200 updates", () => {
    function simulate() {
      const random = seeded(72);
      return run(
        Array.from({ length: 200 }, () => (random() < 0.4 ? weak : strong)),
      );
    }
    expect(simulate()).toEqual(simulate());
  });
});

const line = (
  rank: number,
  value: number,
  unit: "cp" | "mate" = "cp",
): Candidate => ({
  move: ["e2e4", "d2d4", "g1f3"][rank - 1]!,
  depth: 11,
  rank,
  score: { unit, value },
});
const context = { seed: 1, target: 10, inCheck: false, seriousError: true };
const always = { ...defaults, mercyChance: 1 };
describe("candidate policy", () => {
  it("allows controlled forgiveness only on serious errors", () => {
    const lines = [line(1, 200), line(2, 135)];
    expect(choose(lines, context, always)).toMatchObject({
      move: "d2d4",
      gap: 65,
      forgiveness: true,
    });
    expect(
      choose(lines, { ...context, seriousError: false }, always).move,
    ).toBe("e2e4");
    const outcomes = Array.from(
      { length: 40 },
      (_, seed) => choose(lines, { ...context, seed }).move,
    );
    expect(new Set(outcomes).size).toBe(2);
  });
  it("preserves mating lines, forced moves and defense", () => {
    expect(choose([line(1, 200)], context).move).toBe("e2e4");
    expect(choose([line(1, 3, "mate"), line(2, 2, "mate")], context).move).toBe(
      "d2d4",
    );
    expect(choose([line(1, -15), line(2, -30)], context, always).move).toBe(
      "e2e4",
    );
    expect(
      choose(
        [line(1, 200), line(2, 190)],
        { ...context, inCheck: true },
        always,
      ).move,
    ).toBe("e2e4");
    expect(() => choose([], context)).toThrow();
  });
  it("excludes unrelated depths, draw concessions, unsafe gaps and losing moves", () => {
    for (const other of [
      line(2, 119),
      line(2, -1, "mate"),
      { ...line(2, 160), depth: 9 },
      { ...line(2, 160), draws: true },
    ]) {
      expect(choose([line(1, 200), other], context, always).move).toBe("e2e4");
    }
    expect(choose([line(1, 120), line(2, 99)], context, always).move).toBe(
      "e2e4",
    );
    expect(choose([line(1, 20), line(2, -10)], context, always).move).toBe(
      "e2e4",
    );
  });
  it("narrows ordinary selection at higher targets", () => {
    const lines = [line(1, 190), line(2, 145)];
    const config = { ...defaults, variationChance: 1 };
    expect(
      choose(lines, { ...context, target: 0, seriousError: false }, config)
        .move,
    ).toBe("d2d4");
    expect(
      choose(lines, { ...context, target: 20, seriousError: false }, config)
        .move,
    ).toBe("e2e4");
  });
});

it("blends optional skill signals within existing bounds and respects forced moves", () => {
  const signal = { rating: 1900, confidence: 0.3 };
  const neutral: Evidence = { ...strong, grade: "Inaccuracy", cpLoss: 56 };
  const baseline = update(start, neutral);
  expect(
    update(start, neutral, defaults, { ...signal, confidence: 0 }),
  ).toEqual(baseline);
  expect(update(start, { ...strong, choices: 1 }, defaults, signal).state).toBe(
    start,
  );
  const helped = update(start, neutral, defaults, signal);
  expect(helped.state.target).toBeGreaterThan(baseline.state.target);
  expect(
    update(start, neutral, defaults, { ...signal, prior: 1000 }).state.target,
  ).toBeLessThan(helped.state.target);
  expect(
    update(start, neutral, defaults, { ...signal, confidence: 0.1 }).state
      .target,
  ).toBeLessThan(helped.state.target);
  expect(
    update(start, strong, defaults, signal).state.target,
  ).toBeLessThanOrEqual(11);
});

it("styles vary safe selection without relaxing tactical safeguards", () => {
  const lines: Candidate[] = [
    { rank: 1, move: "e2e4", depth: 12, score: { unit: "cp", value: 40 } },
    { rank: 2, move: "d2d4", depth: 12, score: { unit: "cp", value: 35 } },
  ];
  const context = { seed: 0, target: 0, seriousError: false, inCheck: false };
  expect(choose(lines, context, personalities.Precise).move).toBe("e2e4");
  expect(choose(lines, context, personalities.Varied).move).toBe("d2d4");
  expect(choose(lines, context, personalities.Balanced)).toEqual(
    choose(lines, context),
  );
  for (const style of Object.values(personalities)) {
    expect(choose(lines, { ...context, inCheck: true }, style).move).toBe(
      "e2e4",
    );
    expect(
      choose([lines[0]!, { ...lines[1]!, draws: true }], context, style).move,
    ).toBe("e2e4");
  }
});
