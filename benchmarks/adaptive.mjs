// Synthetic paired inputs. No engine search, game outcomes or human measurements.
import {
  choose,
  initial,
  presets,
  fixedSettings,
  seeded,
  settings,
  update,
} from "./.simulation_cache/index.js";

const seed = 4231;
const level = "Club";
const candidates = [200, 175, 135].map((value, i) => ({
  move: ["e2e4", "d2d4", "g1f3"][i],
  rank: i + 1,
  depth: 8,
  score: { unit: "cp", value },
}));
function volatility(values, start) {
  const deltas = values.map(
    (value, i) => value - (i === 0 ? start : values[i - 1]),
  );
  const steps = deltas.map(Math.abs);
  const changes = deltas.filter(Boolean);
  return {
    meanAbsoluteStep: steps.reduce((sum, n) => sum + n, 0) / steps.length,
    peakAbsoluteStep: Math.max(...steps),
    reversals: changes.filter((n, i) => i > 0 && n * changes[i - 1] < 0).length,
  };
}
function simulate(name, strongMove) {
  const random = seeded(seed);
  let state = initial(presets[level].start);
  const targets = [];
  const turns = Array.from({ length: 16 }, (_, i) => {
    const strong = strongMove(i);
    const cpLoss = Math.floor(random() * 20) + (strong ? 0 : 200);
    state = update(state, {
      cpLoss,
      chanceChange: strong ? -1 : -45,
      choices: 32,
      grade: strong ? "Good" : "Blunder",
      reliability: "high",
      phase: "middlegame",
      recapture: false,
      tactical: false,
      materialGap: 0,
    }).state;
    targets.push(state.target);
    const reply = choose(candidates, {
      target: state.target,
      seed: seed + i,
      inCheck: false,
      seriousError: !strong,
    });
    return {
      cpLoss,
      fixedSkill: fixedSettings(level).skill,
      adaptiveTarget: Number(state.target.toFixed(2)),
      depthLimit: settings(state.target).depth,
      gap: reply.gap,
      forgiveness: reply.forgiveness,
    };
  });
  const adaptive = volatility(targets, presets[level].start);
  const fixed = volatility(
    turns.map((turn) => turn.fixedSkill),
    fixedSettings(level).skill,
  );
  if (adaptive.peakAbsoluteStep > 1 + 1e-10 || fixed.peakAbsoluteStep !== 0)
    throw Error("Unexpected difficulty jump");
  return { name, turns, volatility: { adaptive, fixed } };
}
console.log(
  JSON.stringify(
    {
      seed,
      synthetic: true,
      scenarios: [
        simulate("strong", () => true),
        simulate("struggling", () => false),
        simulate("recovering", (i) => i >= 4),
        simulate("alternating", (i) => i % 2 === 0),
        simulate("reversal", (i) => i < 8),
      ],
    },
    null,
    2,
  ),
);
