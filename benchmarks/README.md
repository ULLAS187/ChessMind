# ChessMind benchmarks

See the [Phase 10 quality report](quality.md) for paired 800 ms searches, API timing, held-out prediction checks, volatility and accessibility.

## Opening rating regression

See the [experiment report](opening-rating.md) for data provenance, split sizes, candidate comparisons and uncertainty. The [research guide](../ml/README.md) explains how to reproduce the run with local PGNs.

## Stockfish worker response times

The [recorded run](stockfish-19-lite.json) used Chromium 161.0.8219.4 in headless mode on an AMD Ryzen 7 250 under WSL2, Linux 6.18.33.2. One Stockfish 19 Lite single-threaded worker took 182.4 ms from initialization to UCI readiness. With a 500 ms budget, 15 measured searches returned a median of 500.6 ms and a nearest-rank p95 of 502.8 ms. The p95 is the maximum for this small sample.

The test used Skill Level 10 and MultiPV 3. Each search had to produce a best move and three variations. The adapter ran inside a browser page served by the production build over loopback. It used the same worker throughout, retaining its search cache. One warmup round and five measured rounds each used the following positions in order.

1. Initial position.
2. After 1. e4 c5 2. Nf3 d6.
3. After 1. d4 d5 2. c4 e6.

Each sample measures elapsed browser time from calling search to receiving its parsed result. It excludes rendering. These measurements describe one machine and a fixed time budget. They establish neither playing strength nor user outcomes.

## Reproduce

Install the [development environment](../docs/development/setup.md) and Chromium as described in [testing](../docs/development/testing.md). From the repository root run

```sh
pnpm build
pnpm --filter @chessmind/web start -p 3200
```

Run `pnpm --filter @chessmind/web exec node scripts/benchmark.mjs` in a second terminal. The script prints hardware, browser version, raw timings and summary statistics. Stop the server with Ctrl+C.

## Controller comparison

After the locked install, run `pnpm --silent simulate` from the root. The [simulation](adaptive.mjs) compiles the standalone controller with workspace TypeScript and emits per-turn JSON. The results below use seed 4231. Rerunning with identical inputs produced byte-identical output.

Each scenario uses 16 synthetic human moves with 32 legal choices, balanced material, high search confidence and no tactical or recapture flags. Good moves lose 0–19 cp and one estimated percentage point. Blunders lose 200–219 cp and 45 points. The recovery sequence starts with four blunders followed by twelve good moves.

| Scenario   | Fixed Club skill throughout | Adaptive target after 4 | After 8 | After 16 | Final depth limit |
| ---------- | --------------------------: | ----------------------: | ------: | -------: | ----------------: |
| Strong     |                          10 |                   11.80 |   14.93 |    20.00 |                18 |
| Struggling |                          10 |                    6.27 |    2.27 |     0.00 |                 8 |
| Recovering |                          10 |                    6.27 |    4.18 |     8.15 |                12 |

Fixed Club always requests skill 10 and three lines. Adaptive Club starts at target 10 and requests skill 20 with four lines. Its depth cap and selection policy vary. The target and Stockfish skill use separate scales.

To isolate selection, each turn supplies the same three synthetic depth-eight scores of +200, +175 and +135 cp. The selection seed is 4231 plus the zero-based turn index. The struggling scenario used the wider forgiveness margin once. The others never exceeded the normal gap. These fixtures exercise controller behavior only. They provide no engine strength calibration, human outcomes or win rates.

## Assisted adaptation

Run `pnpm api` on loopback port 8000, then `pnpm simulate:ml` in another terminal. The [script](inference.mjs) uses White's measured opening features from the browser fixture through 10...Nbd7. It sends one warm-up and 30 timed requests directly to FastAPI. The local run measured median / p95 of 2.53 / 4.73 ms round trip and 0.167 / 0.259 ms for inference. Browser extraction and the Next.js proxy are excluded. Timing depends on the machine.

Model `linear-v1-d8f20d616113` returned 1611.51 ± 353.06 with influence confidence 0.294. Replay eight identical synthetic follow-up observations from target 10 and an empty evidence window.

| Controller                         | Final target |
| ---------------------------------- | -----------: |
| Heuristic                          |      10.2294 |
| Assisted                           |      10.3234 |
| Assisted with long-term input 1700 |      10.3881 |

This isolates the change in target. It measures neither human outcomes nor improved playing strength.
