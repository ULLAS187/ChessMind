import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

for (const mode of ["fixed", "adaptive"])
  test("Stockfish " + mode + " Club search latency", async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [
      "scripts/benchmark.mjs",
      "--" + mode,
    ]);
    const result = JSON.parse(stdout);
    expect(result.samples).toHaveLength(15);
    expect(result.config.moveTimeMs).toBe(800);
    console.log(mode, JSON.stringify(result));
  });

const features = {
  mean_loss: 3.2,
  loss_sd: 7.166589146867567,
  best_rate: 0.2,
  mistake_rate: 0,
  blunder_rate: 0,
  mean_choices: 26.7,
  capture_rate: 0,
  check_rate: 0,
  development: 2,
  castled: 1,
};
const model = "linear-v1-d8f20d616113";
const api = "http://127.0.0.1:8100";
async function predict(input: Record<string, number>) {
  const response = await fetch(api + "/inference", {
    method: "POST",
    body: JSON.stringify({
      schema_version: "opening-v1",
      depth: 5,
      features: input,
    }),
    headers: { "content-type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw Error("Inference status " + response.status);
  const value: {
    model_version: string;
    rating: number;
    radius: number;
    latency_ms: number;
  } = await response.json();
  if (
    value.model_version !== model ||
    ![value.rating, value.radius, value.latency_ms].every(Number.isFinite)
  )
    throw Error("Unexpected prediction");
  return value;
}
function timing(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = (p: number) => sorted[Math.ceil(sorted.length * p) - 1]!;
  return { median: (sorted[14]! + sorted[15]!) / 2, p95: rank(0.95), samples };
}
test("FastAPI loopback latency", async () => {
  const network = [],
    compute = [];
  await predict(features);
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    const prediction = await predict(features);
    network.push(performance.now() - start);
    compute.push(prediction.latency_ms);
    expect(prediction.rating).toBeCloseTo(1611.51, 2);
  }
  console.log(
    "inference",
    JSON.stringify({
      model,
      roundTripMs: timing(network),
      computeMs: timing(compute),
    }),
  );
});

test("January holdout through production inference", async () => {
  const path = process.env.CHESSMIND_HOLDOUT;
  test.skip(
    !path,
    "Set CHESSMIND_HOLDOUT to the absolute January feature file path",
  );
  const data: {
    rows: { split: string; x: number[]; rating: number }[];
    schema: { features: string[] };
    metadata: { depth: number };
  } = JSON.parse(await readFile(path!, "utf8"));
  // Only this prepared dataset is known to match the shipped model's split.
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(data.rows))
    .digest("hex");
  if (
    fingerprint !==
    "60e9bd9a384d544b9bb9417d2318e93421e7b785f432038dadf234c1bb6b41f5"
  )
    throw Error("Expected the January reference rows");
  expect(data.metadata.depth).toBe(5);
  expect(data.schema.features).toEqual(Object.keys(features));
  const rows = data.rows.filter((row) => row.split === "test");
  expect(rows.length).toBe(49);
  const band = (n: number) => (n < 1400 ? 0 : n < 1800 ? 1 : 2);
  let absolute = 0,
    squared = 0,
    correct = 0,
    covered = 0;
  for (const row of rows) {
    const input = Object.fromEntries(
      data.schema.features.map((key, i) => [key, row.x[i]!]),
    );
    const { rating, radius } = await predict(input);
    const error = Math.abs(row.rating - rating);
    absolute += error;
    squared += error ** 2;
    if (error <= radius) covered++;
    if (band(row.rating) === band(rating)) correct++;
  }
  const n = rows.length;
  const metrics = {
    model,
    n,
    mae: absolute / n,
    rmse: Math.sqrt(squared / n),
    correct,
    covered,
  };
  console.log("holdout", JSON.stringify(metrics));
  expect(metrics.mae).toBeCloseTo(156.16, 2);
  expect(metrics.rmse).toBeCloseTo(187.85, 2);
  expect(correct).toBe(31);
  expect(covered).toBe(47);
});
