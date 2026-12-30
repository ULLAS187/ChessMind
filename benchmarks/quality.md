# Phase 10 quality report

This run measures software behavior on one machine. The rating test uses historical Lichess games. Controller inputs, coaching evaluations and dashboard fixtures are synthetic. No human study measured learning, fairness, playing strength or enjoyment.

## Reproduction

Install the locked [development environment](../docs/development/setup.md) and Chromium. From the project root with ports 3100 and 8100 free, run each command separately.

```sh
pnpm test
pnpm --silent simulate
pnpm build
pnpm measure
pnpm e2e
```

The [benchmark configuration](../apps/web/benchmark.config.ts) starts the production web build and FastAPI on loopback with local coaching and an isolated SQLite database. It runs serially. The [runtime checks](../apps/web/tests/runtime.bench.ts) print JSON. Without a dataset the rating test explicitly skips. To include it, follow [January preparation](../ml/README.md#reproduce-the-public-run) through the prepare step. Use the absolute path to your prepared file.

```sh
CHESSMIND_HOLDOUT="$PWD/ml/data/public.json" pnpm measure
```

Keep private data out of reports. This run used the existing local `ml/data/opening.json`. The runner compares the SHA-256 of the JSON-serialized rows against the January reference, checks feature order and depth, then posts only numeric features, schema and depth. The hash covers the ordered split assignments and labels. A different dataset requires a separate evaluation.

## Timing

[Recorded samples](phase-10.json) include worker initialization and search milliseconds, inference request and compute milliseconds, environment and aggregate accuracy. The machine ran Linux 6.18.33.2 under WSL2 on an AMD Ryzen 7 250, Node 22.22.1, headless Chromium 161.0.8219.4 and Python 3.14.4.

| Operation                    | Samples | Median ms | p95 ms |
| ---------------------------- | ------: | --------: | -----: |
| Fixed Club search            |      15 |     800.3 |  801.0 |
| Adaptive Club search         |      15 |      88.6 |  156.0 |
| FastAPI inference round trip |      30 |     3.589 |  5.417 |
| Model computation            |      30 |     0.192 |  0.267 |

The [browser harness](../apps/web/scripts/benchmark.mjs) times the real UCI adapter and Stockfish 19 Lite WASM. Fixed ran first. Each configuration used a new browser and one worker. Startup took 208.1 ms fixed and 190.8 ms adaptive. One warmup round and five measured rounds searched the initial position, then the positions after 1. e4 c5 2. Nf3 d6 and 1. d4 d5 2. c4 e6. The worker retained search state within each configuration. Each result needed a best move and the requested number of variations.

Fixed used skill 10 and three variations. Adaptive used skill 20, four variations and the starting Club target's depth limit of 13. Both allowed 800 ms. Depth-limited searches can stop early. This comparison excludes grading, analysis wait, move selection and rendering. It measures search time under those settings. It cannot determine which opponent plays better.

The API benchmark sends the same ten White opening statistics as the [assisted simulation](README.md#assisted-adaptation) with one warmup request. Node times each request through JSON decoding directly on port 8100. The nested API timer covers model load, checks and prediction. Browser extraction and proxy time are excluded. Median uses the central observation or the mean of the central pair. The nearest-rank p95 is observation 15 or 29 respectively. Small samples and varying system load limit comparisons. Timings are observations, with no machine-specific pass threshold.

## Rating accuracy

The installed model `linear-v1-d8f20d616113` reproduced the [January test results](opening-rating.md) over 49 player-disjoint held-out rows. Mean absolute error was 156.16 rating points and root mean squared error was 187.85. Predicted and actual bands matched for 31/49 (63.27%) using cutoffs of 1400 and 1800. The saved nominal 90% interval covered 47/49 (95.92%). The constant middle band gets 32/49. This is a regression check on the original holdout, with no retraining or fresh population validation.

## Controller volatility

The [seeded comparison](adaptive.mjs) uses the [paired synthetic protocol](README.md#controller-comparison) with seed 4231. The alternating case starts strong and switches every move. Reversal switches from strong to struggling after eight moves. Two runs produced byte-identical JSON.

| Scenario    | Final target | Mean absolute step | Peak absolute step | Reversals |
| ----------- | -----------: | -----------------: | -----------------: | --------: |
| Strong      |        20.00 |              0.625 |              0.812 |         0 |
| Struggling  |         0.00 |              0.625 |              1.000 |         0 |
| Recovering  |         8.15 |              0.613 |              1.000 |         1 |
| Alternating |         2.89 |              0.471 |              0.726 |         1 |
| Reversal    |         9.02 |              0.678 |              1.000 |         1 |

Each step is the new target minus its predecessor, starting at 10. Compute the mean and maximum magnitude across all 16 unrounded changes. Count sign switches after dropping zero changes. Fixed Club skill remained at 10 with zero movement in all cases. Its skill and the adaptive target use distinct scales. The simulation fails if any adaptive step exceeds one unit beyond floating-point tolerance or fixed skill changes.

## Coaching and chess facts

The [coaching checks](../apps/web/tests/coach-accuracy.test.ts) use eight hand-labelled FEN and UCI pairs covering a knight fork, double check, underpromotion, en passant, forced defense, castling, ordinary check and checkmate. All 8/8 matched the expected SAN, played move, exact motif list and opening sentence. The validator accepted 8/8 matching plans and rejected 24/24 single-role mutations to the played move, alternative or reply. Synthetic evaluations isolate the renderer. These counts cover selected deterministic claims only. They cannot estimate general language-model accuracy. No external coaching provider received data.

[Additional rule regressions](../packages/chess-core/positions.test.ts) cover pinned and unpinned en passant, castling through an attacked square and checkmate on halfmove 150.

## Accessibility, responsiveness and recovery

[Chromium quality tests](../apps/web/tests/quality.spec.ts) ran axe-core 4.14.1 against WCAG 2.0 and 2.1 A and AA tags. They exercised computer setup, a keyboard-played e4, the populated dashboard and an interactive practice position at 320 × 800 dark and 1280 × 800 light. Dashboard inputs came from the deterministic test archive. All eight states fit horizontally.

Initial scans flagged eight edge-square buttons in both play and practice. Rank and file decorations now use CSS with the full coordinate preserved in each button's accessible name. Coordinate colors and chart label contrast were adjusted. The final eight scans reported zero violations. Axe left symbolic grade and SVG label contrast incomplete. Separate computed sRGB foreground/background tests measured 6.99:1 for the sampled grade and minimum chart label ratios of 8.15:1 dark and 5.80:1 light. The checks require at least 4.5:1. They cover the sampled solid colors only. Manual assistive technology review remains necessary before claiming conformance.

The recovery test used Chromium's 4× CPU slowdown setting at 360 × 640, blocked the first Stockfish script and aborted coaching requests. Retry restored play, e4 received a computer reply and local feedback, resignation completed and a fresh game reached White's turn with empty history. This tests renderer pressure and connectivity failures. Worker CPU behavior, battery usage, low RAM and physical mobile devices were not measured.

The wider browser suite also exercised failed inference, analysis retries, interrupted searches, consecutive games, touch input, promotion, saved games, review and training. The model and coaching checks use the local API or controlled fixtures. No paid provider was tested.
