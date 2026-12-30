# Verification

Install the locked web, API and research environments per [setup](setup.md). Run these commands in order from the root.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @chessmind/web exec playwright install chromium --only-shell
pnpm e2e
```

Use `pnpm format` to apply Prettier and Ruff formatting. ESLint and Ruff lint sources. Next generates route types before strict tsc, and mypy checks API code and tests in strict mode. Vitest checks valid, malformed, failed and timed-out responses. pytest exercises the ASGI contract. Playwright starts the production web build and a separate API on loopback ports 3100 and 8100. Keep these ports free. CI adds browser OS dependencies with `--with-deps`.

For manual recovery testing, stop the local API while the web server runs. Refresh /status, confirm the web row stays online and the API row reports unavailable, restart the API and use Refresh again. Test keyboard operation, both color schemes and narrow screens. Record actual results and limitations per phase.

## Local play

Run `pnpm --filter @chessmind/chess-core test` for isolated rules checks. Root lint, type checks and tests also cover the package. Playwright exercises the production build in Chromium, including touch emulation.

1. Start `pnpm dev` with the API stopped. Visit / and select e2. Check that e3 and e4 are marked. Try e5 and confirm the pawn stays on e2.
2. Play e2 to e4 and drag c7 to c5. Check the two highlighted squares, history and active player. Flip the board. Use arrow keys and Enter to play Nf3.
3. Export PGN, download it and start a new game. Paste the file contents into Import with PGN selected. Confirm the position and history return. Try malformed FEN and close the error dialog. The current game should remain intact.
4. Import FEN `7k/P7/8/8/8/8/8/7K w - - 0 1`. Move a7 to a8 and choose a knight. Expect a draw by insufficient material.
5. Start fresh and play `1. f3 e5 2. g4 Qh4#`. Confirm Black wins and further moves are disabled. Start new games to test resignation, agreed draw and cancellation.
6. Import PGN `1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 *`. Use Draw to declare Ng8 for threefold repetition. The game should end without playing the declared move.

## Computer play

Run `pnpm --filter @chessmind/engine test` for protocol tests. Root tests also check stale replies, illegal moves and the original local game. Playwright exercises the actual worker. For Firefox, run `pnpm --filter @chessmind/web exec playwright install firefox` and then `pnpm --filter @chessmind/web exec playwright test --browser=firefox` after building. CI runs Chromium.

1. Open / without FastAPI. Select Play computer, Black and Expert. Start a new game. Check that Black faces you and the computer moves first.
2. Flip the board during search. Start another game in Local mode before the reply arrives. Confirm the fresh board remains unchanged.
3. Try White at Casual. Play e4 and check that one legal reply appears. Try Random. The board should face the assigned player.
4. Block the worker script in browser developer tools before starting a computer game. Unblock and retry, or switch to local play. Confirm the position survives.
5. Start a computer game as White. Import PGN `1. e4 *` and confirm Stockfish replies. Export before leaving. Browsers can suppress unload warnings, especially on mobile.

See the [benchmark procedure](../../benchmarks/README.md) for actual MultiPV and timing checks.

## Move analysis

Run `pnpm --filter @chessmind/evaluation test` for known positions, score normalization, mate transitions, loss thresholds, legal alternatives and tactical detection. Root tests cover the UCI score-bound filter, queue behavior and reset isolation. Browser tests exercise real Stockfish in the production build.

1. Choose Import, select PGN and paste `1. f3 e5 2. g4 *`. Wait for the move grades. Black can mate in one, so expect −M1 and a blunder for g4.
2. Flip the board. The bar should flip and retain its sign. Select g4. Inspect the earlier board, toggle the alternative arrow and expand How grades work. The suggested move can vary by search.
3. Close the dialog and play d8 to h4. Confirm checkmate. Inspect Qh4# and check that analysis shows a terminal position without a numerical centipawn loss.
4. Start a fresh local game. Play e4 and c5 quickly. Both moves should receive grades. Open each move to compare the mover-relative change against the White-perspective scores.
5. To exercise retry, block the Stockfish JS request before the first local move. Play another move while analysis is unavailable. Unblock the request and select Retry analysis. Both grades should appear without resetting the board.

## Adaptive opponent

Run `pnpm --filter @chessmind/adaptive-engine test` for estimator, stability and selection tests. Root tests include draw prevention, report ordering, delayed analysis, failure recovery and fixed versus adaptive requests. Run `pnpm simulate` for the [seeded comparison](../../benchmarks/README.md#controller-comparison).

1. Select Play computer, White and Club. Start at 10.00 / 20. Play e4 and wait for the reply. Select the adaptive target. Check the two history entries, move quality, confidence and depth. Exact moves and estimates can vary.
2. Import PGN `1. f3 e5 *` in adaptive mode. Confirm the target resets and imported moves receive no difficulty entries. Play g2 to g4. Expect Qh4#, a lower target and a forced mate explanation.
3. Start another computer game. Confirm the adaptive target resets without a mode or time selector. Start as Black to check that Stockfish moves first.

## Offline training

Root checks also run Ruff, strict mypy and pytest in the research environment. Run `uv run --directory ml --locked pytest` for isolated verification. Tests exercise PGN rejection, compressed input, fixed feature order, real Stockfish, identity and prefix separation, held-out label isolation, interval ranks and JSON reconstruction. Numerical fixtures only test implementation invariants.

Follow the [reproduction commands](../../ml/README.md#reproduce-the-public-run). Check that 326 rows survive and the four splits contain 195, 49, 33 and 49 games. Confirm that both JSON files share a version. Compare held-out scores to the [experiment report](../../benchmarks/opening-rating.md). Repeating the run requires fresh output names.

## Optional ML assistance

1. Start `pnpm api` and `pnpm dev` separately after [setup](setup.md). Open the game. Select Play computer and ML assistance. Enter 1700 or leave the rating blank.
2. Start a standard game. Play ten full moves. Inspect the difficulty target and the network request to `/api/inference`. Verify ten statistics, schema and depth. The entered rating and move list stay local.
3. Check the model version, interval, confidence and latency. Play another non-forced move and inspect difficulty history after grading.
4. Stop the API. Repeat with a new assisted game. Confirm the unavailable message and a legal computer reply after move eleven. Without assistance there should be no inference request.

The browser tests script the opening replies and run real Stockfish feature extraction. They check training parity and continued play after a blocked request. Unit tests cover resets, termination, malformed outputs and timeout. Run [the paired simulation](../../benchmarks/README.md#assisted-adaptation) for latency and controller measurements.

## Coaching

- Run `pnpm dev` and play 1. f3 e5 2. g4 locally. Check that the coach identifies the threat of Qh4#. Check that feedback appears without a level selector.
- Confirm the summary and review show the alternative automatically. Request a hint. The suggested piece starts on d8 after analysis. Play Qh4# and confirm the new feedback explains checkmate.
- Stop the API and play a move. Verify local feedback remains visible and legal moves still work.
- For a provider smoke test, follow [setup](setup.md#optional-ai-coach). Play a game you agree to share. Check the provider label and inspect the request for the three move roles and absence of credentials. A timeout or invalid plan leaves the Local label.

The API tests mock provider HTTP responses and cover altered references, extra claims, timeout, cache expiry and usage limits. Browser tests use real Stockfish, a local-only API and intercepted model responses. They exercise automatic feedback, slow and failed requests, the production proxy and narrow screens without contacting cloud services.

## Local profile

Use an isolated database per [setup](setup.md#local-profile). Automated tests use disposable SQLite files and synthetic evidence fixtures. No human improvement study was performed.

1. Start a computer game as White. Import PGN `1. f3 e5 *` and play g4. Wait for Qh4# and grading. Open Profile, save twice and export JSON.
2. Verify one game, two imported plies, the g4 adjustment and the reply settings. Check that error rates remain null and clock groups empty. Restart the API and export again to verify persistence.
3. Play a local game, resign after both sides move and select your side before saving. Check that only that side contributes. Stop the API and retry export. The board should remain usable.
4. Restart the API. Cancel deletion and verify history remains. On the disposable database only, confirm deletion and check the next export has no games or ratings.

## Dashboard and training

1. Open Dashboard from the game header. Confirm the game remains in its own tab. With an empty database, expect guidance on saving your first game. Stop the API and refresh. Restart the API and use Refresh to recover.
2. Start a computer game as White. Select Varied. Import PGN `1. f3 e5 *`, play g4 and wait for Qh4# and all grades. Save through Profile. Refresh Dashboard and choose the saved game.
3. Use Last, Previous and the notation buttons. Verify the final mate and g4 analysis. If the g4 report has sufficient confidence and a legal alternative, select Practice this move. Try the original move, retry and use Show solution. Return to review. Confirm history stays unchanged.
4. Check the reported rating and opening estimate after saving assisted games with an entered rating and a completed prediction. Accuracy needs at least three saved games and 12 eligible player moves per window. Compare chart observations with the exported profile. Repeat with a narrow viewport and dark theme.
5. Start another game with Precise. Check the adaptive history for the selected style. The opening target and 800 ms search budget remain independent of style.

Vitest uses synthetic records for exclusions, chart arithmetic, illegal lines, promotions and style safeguards. Playwright exercises both isolated fixtures and an actual saved Stockfish game through the migrated test API. No human performance claims follow from these tests.

## Phase 10 quality checks

Use the [quality report](../../benchmarks/quality.md) for measured results, dataset requirements and reproduction. Run `pnpm measure` after the production build. Stop Playwright before starting another suite. The benchmark reuses its ports. No cloud credentials are required.

- Run `pnpm --filter @chessmind/web exec playwright test quality.spec.ts --workers=1` to isolate accessibility, responsive layout and throttled recovery.
- Run `pnpm --filter @chessmind/web exec vitest run tests/coach-accuracy.test.ts` for the labelled coaching checks.
- Run `pnpm --filter @chessmind/chess-core exec vitest run positions.test.ts` for the chess-rule fixtures.
- For manual review, move focus to e2, press Enter, ArrowUp twice and Enter. Confirm e4, visible focus, feedback and the move list. Flip the board and inspect coordinates in both themes. Check keyboard navigation, contrast, chart text alternatives and zoom with a populated dashboard. Screen-reader review remains a separate manual check.

## Release screenshots

After the production build and Chromium setup above, stop any other Playwright run. From the root, run the following command to replace the three PNGs in `docs/images`.

```sh
pnpm --filter @chessmind/web exec playwright test --config screenshots.config.ts
```

The [capture tests](../../apps/web/tests/release.capture.ts) reuse the production servers, a new temporary SQLite file and local coaching. Chromium uses a 1320 × 960 viewport and full-page capture. The light game imports the Ruy Lopez through 5...Be7 and plays 6.Re1. The dark game imports 1.f3 e5, plays 2.g4, checks the mating reply and opens the alternative diagram. Saving that game supplies the dashboard review. No mock responses or personal profiles are used. Inspect each PNG for clipping and readable text. Scores and alternatives can vary with search timing.

The API suite also [tests the documented JSON examples](../../apps/api/tests/test_documentation.py) against a migrated disposable database. Finish with the [local production checks](../release/local.md) and [release checklist](../release/checklist.md).
