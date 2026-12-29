// Paired synthetic follow-up moves using a real API estimate for White after 10...Nbd7.
import { initial, update } from "./.simulation_cache/index.js";
const body = JSON.stringify({
  schema_version: "opening-v1",
  depth: 5,
  features: {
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
  },
});
const samples = [];
let prediction;
for (let i = 0; i <= 30; i++) {
  const start = performance.now();
  const response = await fetch("http://127.0.0.1:8000/inference", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(1500),
    redirect: "error",
  });
  if (!response.ok) throw Error("Inference failed: " + response.status);
  prediction = await response.json();
  if (i)
    samples.push({
      roundTrip: performance.now() - start,
      compute: prediction.latency_ms,
    });
}
function timing(key) {
  const sorted = samples.map((s) => s[key]).sort((a, b) => a - b);
  return { median: (sorted[14] + sorted[15]) / 2, p95: sorted[28] };
}
function trajectory(signal) {
  let state = initial(10);
  return [56, 56, 20, 30, 40, 120, 70, 56].map((cpLoss) => {
    state = update(
      state,
      {
        cpLoss,
        chanceChange: 0,
        choices: 32,
        phase: "middlegame",
        recapture: false,
        materialGap: 0,
        tactical: false,
        reliability: "high",
        grade: cpLoss <= 25 ? "Good" : cpLoss <= 75 ? "Inaccuracy" : "Mistake",
      },
      undefined,
      signal,
    ).state;
    return Number(state.target.toFixed(4));
  });
}
console.log(
  JSON.stringify(
    {
      prediction,
      roundTripMs: timing("roundTrip"),
      computeMs: timing("compute"),
      heuristic: trajectory(),
      assisted: trajectory(prediction),
      withPrior: trajectory({ ...prediction, prior: 1700 }),
    },
    null,
    2,
  ),
);
