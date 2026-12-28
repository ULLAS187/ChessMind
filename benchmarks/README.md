# Stockfish worker response times

## Phase 2 results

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
