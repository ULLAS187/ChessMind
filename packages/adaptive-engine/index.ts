// No runtime dependencies. The caller supplies player evidence and legal engine lines.
export const presets = {
  Casual: { fixedSkill: 0, start: 3 },
  Club: { fixedSkill: 10, start: 10 },
  Expert: { fixedSkill: 20, start: 17 },
} as const;

export function fixedSettings(level: keyof typeof presets) {
  return { skill: presets[level].fixedSkill, multiPV: 3 };
}

export const defaults = {
  window: 8,
  decay: 0.84,
  evidence: 4,
  cpScale: 200,
  chanceScale: 40,
  neutral: 0.72,
  deadBand: 0.06,
  smoothing: 0.22,
  ratingCenter: 1550,
  ratingSpan: 1000,
  modelWeight: 0.25,
  priorWeight: 0.4,
  maxStep: 1,
  lowWeight: 0.35,
  moderateWeight: 0.75,
  obviousWeight: 0.25,
  simpleChoices: 3,
  complexChoices: 28,
  simpleWeight: 0.8,
  openingWeight: 0.85,
  endgameChoices: 15,
  imbalance: 5,
  imbalanceWeight: 0.8,
  tacticalWeight: 1.1,
  pauseMs: 120000,
  pauseWeight: 0.5,
  inconsistency: 0.6,
  minDepth: 8,
  maxDepth: 18,
  lines: 4,
  safeDepth: 7,
  tightGap: 10,
  looseGap: 55,
  mercyGap: 80,
  mercyChance: 0.4,
  variationChance: 0.75,
  lead: 100,
};
export type Config = Readonly<typeof defaults>;
export type Evidence = {
  cpLoss: number | null;
  chanceChange: number;
  grade:
    | "Best"
    | "Forced"
    | "Good"
    | "Inaccuracy"
    | "Mistake"
    | "Blunder"
    | "Winning"
    | "Missed mate"
    | "Facing mate"
    | "Escaped mate";
  reliability: "low" | "moderate" | "high";
  choices: number;
  phase: "opening" | "middlegame" | "endgame";
  recapture: boolean;
  tactical: boolean;
  materialGap: number;
  elapsedMs?: number;
};
export const personalities = {
  Balanced: defaults,
  Precise: { ...defaults, variationChance: 0, mercyChance: 0 },
  Varied: { ...defaults, variationChance: 1, mercyChance: 0.2 },
} satisfies Record<string, Config>;
export type Personality = keyof typeof personalities;

type Sample = { quality: number; weight: number };
export type State = {
  target: number;
  performance: number | null;
  confidence: number;
  samples: readonly Sample[];
};
export const scale = 20;
const clamp = (n: number, max = 1) => Math.max(0, Math.min(max, n));
export function initial(target: number): State {
  if (!Number.isFinite(target) || target < 0 || target > scale)
    throw RangeError("Invalid target");
  return { target, performance: null, confidence: 0, samples: [] };
}

function sample(e: Evidence, c: Config): Sample {
  const severe = e.grade === "Blunder" || e.grade === "Missed mate";
  const quality =
    e.grade === "Best"
      ? 1
      : severe
        ? 0
        : 1 -
          clamp(
            Math.max(
              (e.cpLoss ?? 0) / c.cpScale,
              -e.chanceChange / c.chanceScale,
            ),
          );
  let weight =
    e.reliability === "low"
      ? c.lowWeight
      : e.reliability === "moderate"
        ? c.moderateWeight
        : 1;
  if (e.recapture || e.choices <= c.simpleChoices) weight *= c.obviousWeight;
  else if (
    e.choices < (e.phase === "endgame" ? c.endgameChoices : c.complexChoices)
  )
    weight *= c.simpleWeight;
  if (e.phase === "opening" && quality >= c.neutral) weight *= c.openingWeight;
  if (e.materialGap >= c.imbalance) weight *= c.imbalanceWeight;
  if (e.tactical) weight *= c.tacticalWeight;
  if ((e.elapsedMs ?? 0) > c.pauseMs) weight *= c.pauseWeight;
  return { quality, weight: clamp(weight) };
}

export type SkillSignal = {
  rating: number;
  confidence: number;
  prior?: number;
};

export function update(
  state: State,
  e: Evidence,
  c: Config = defaults,
  signal?: SkillSignal,
) {
  if (e.choices <= 1 || e.grade === "Forced")
    return { state, reason: "Only legal move. Target held." };
  if (e.grade === "Facing mate")
    return { state, reason: "Already facing forced mate. Target held." };
  const current = sample(e, c);
  const samples = [current, ...state.samples].slice(0, c.window);
  let sum = 0,
    total = 0;
  const weights = samples.map(({ quality, weight }, i) => {
    const w = weight * c.decay ** i;
    sum += quality * w;
    total += w;
    return w;
  });
  if (!total) return { state, reason: "Insufficient evidence. Target held." };
  const performance = sum / total;
  const spread = Math.sqrt(
    samples.reduce(
      (s, x, i) => s + weights[i]! * (x.quality - performance) ** 2,
      0,
    ) / total,
  );
  const confidence =
    clamp(total / c.evidence) * clamp(1 - c.inconsistency * spread);
  const offset = performance - c.neutral;
  const drive = Math.sign(offset) * Math.max(0, Math.abs(offset) - c.deadBand);
  let step = scale * c.smoothing * drive * confidence * current.weight;
  let assisted = false;
  if (
    signal &&
    Number.isFinite(signal.rating) &&
    Number.isFinite(signal.confidence) &&
    signal.confidence > 0
  ) {
    const rating =
      signal.prior !== undefined && Number.isFinite(signal.prior)
        ? signal.rating * (1 - c.priorWeight) + signal.prior * c.priorWeight
        : signal.rating;
    const anchor =
      scale * clamp(0.5 + (rating - c.ratingCenter) / c.ratingSpan);
    const weight =
      c.modelWeight * clamp(signal.confidence) * (1 - confidence / 2);
    step =
      (1 - weight) * step +
      weight *
        clamp(current.weight) *
        Math.max(-1, Math.min(1, (anchor - state.target) / 4));
    assisted = true;
  }
  const target = clamp(
    state.target + Math.sign(step) * clamp(Math.abs(step), c.maxStep),
    scale,
  );
  const trend = assisted
    ? "Recent play and the confidence-weighted opening estimate. Target " +
      (target > state.target
        ? "raised."
        : target < state.target
          ? "lowered."
          : "held.")
    : target > state.target
      ? "Strong recent play. Target raised."
      : target < state.target
        ? "Recent errors. Target lowered."
        : drive === 0
          ? "Within the stable range. Target held."
          : "Difficulty limit reached. Target held.";
  const reason =
    (e.recapture || e.choices <= c.simpleChoices
      ? "Limited choice or recapture counted less. "
      : "") + trend;
  return { state: { target, confidence, performance, samples }, reason };
}

export function settings(target: number, c: Config = defaults) {
  return {
    skill: 20,
    multiPV: c.lines,
    depth: Math.round(
      c.minDepth + (c.maxDepth - c.minDepth) * clamp(target / scale),
    ),
  };
}

export type Candidate = {
  move: string;
  rank: number;
  depth: number;
  score: { unit: "cp" | "mate"; value: number };
  draws?: boolean;
};
export type Selection = {
  move: string;
  reason: string;
  gap: number;
  forgiveness: boolean;
};
export function seeded(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let z = Math.imul(x ^ (x >>> 15), 1 | x);
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

// Scores here are from the computer's perspective, unlike the White UI score.
export function choose(
  lines: readonly Candidate[],
  context: {
    target: number;
    seed: number;
    inCheck: boolean;
    seriousError: boolean;
  },
  c: Config = defaults,
): Selection {
  const first = lines.find((line) => line.rank === 1);
  if (!first) throw Error("Missing principal variation");
  const hold = (line: Candidate, reason: string) => ({
    move: line.move,
    reason,
    gap: 0,
    forgiveness: false,
  });
  const mate = lines
    .filter(
      (line) =>
        line.depth === first.depth &&
        !line.draws &&
        line.score.unit === "mate" &&
        line.score.value > 0,
    )
    .sort((a, b) => a.score.value - b.score.value)[0];
  if (mate) return hold(mate, "Preserved forced mate.");
  if (first.score.unit === "mate" || first.score.value < 0 || context.inCheck)
    return hold(first, "Kept the strongest defense.");
  if (first.depth < c.safeDepth || first.draws)
    return hold(first, "Kept the principal line.");
  const value = first.score.value;
  const strength = clamp(context.target / scale);
  const normal = c.looseGap - (c.looseGap - c.tightGap) * strength;
  const random = seeded(context.seed);
  const allow = context.seriousError && random() < c.mercyChance;
  const cap = allow ? c.mercyGap : normal;
  const floor = value >= c.lead ? c.lead : 0;
  const alternatives = lines.filter(
    (line) =>
      line.rank !== 1 &&
      line.move !== first.move &&
      !line.draws &&
      line.depth === first.depth &&
      line.score.unit === "cp" &&
      line.score.value >= floor &&
      line.score.value <= value &&
      value - line.score.value <= cap,
  );
  if (!alternatives.length)
    return hold(first, "No comparable safe alternative.");
  if (!allow && random() >= c.variationChance * (1 - strength))
    return hold(first, "Selected the strongest line.");
  const picked = alternatives[Math.floor(random() * alternatives.length)]!;
  const gap = value - picked.score.value;
  const forgiveness = allow && gap > normal;
  return {
    move: picked.move,
    reason: forgiveness
      ? "Allowed a wider margin after a serious error."
      : "Selected a close alternative.",
    gap,
    forgiveness,
  };
}
