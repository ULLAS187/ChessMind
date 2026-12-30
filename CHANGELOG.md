# Changelog

## Unreleased · Phase 11

- Added [local production instructions](docs/release/local.md), separate web and API Docker targets, Linux loopback Compose configuration and a [manual checklist](docs/release/checklist.md).
- Reworked the README with reproducible screenshots from real browser play, move analysis and saved game review. Added contribution, issue and pull request templates.
- Updated architecture diagrams, adaptive and coaching examples, API contracts and error handling notes. Added an isolated test for the documented requests and responses.
- Recorded [dependency licenses, attribution and open distribution questions](docs/release/licenses.md). Restored the roadmap and changelog to Git's visible files.
- Verified native production operation from a fresh local checkout. Checked Compose and the filtered Docker context offline. Full container execution remains pending. No project license or deployment changes.

## Phase 10

- Added paired Stockfish and FastAPI benchmarks, original holdout verification and seeded difficulty volatility measurements. Recorded methods, samples and limits in [the quality report](benchmarks/quality.md).
- Added chess-rule regressions and labelled coaching checks for factual statements and altered move references.
- Added accessibility, keyboard, layout and throttled recovery tests. Fixed board coordinate labelling and improved coordinate and chart contrast.

## Phase 9

- Added a local player dashboard with separate rating charts, accuracy windows, recurring patterns and practice suggestions.
- Added chronological game replay with move annotations and navigation from the starting position through the result.
- Added one-move training from saved errors with legal alternatives, promotion, retries and solution reveal.
- Added Balanced, Precise and Varied adaptive personalities and optional personality metadata on saved games.
- Verified the dashboard with isolated fixtures and a saved Stockfish game. Existing game records need no migration.

## Phase 8

- Made every computer game adaptive with an internal 800 ms search limit. Aligned Draw and Resign with New game.
- Enabled automatic move feedback and provider requests. Provider choice stays in the API configuration. Added explanations to move review.

- Added opt-in local saves for completed games, per-ply analysis, adaptive decisions and available rating estimates.
- Added SQLAlchemy storage, a reversible Alembic migration and a single local SQLite profile with JSON export and confirmed deletion.
- Added evidence thresholds for recurring tactical errors, phase and piece statistics, clock-aware analysis and progress comparisons.
- Verified migration, persistence, duplicate handling, evidence exclusions and browser recovery with isolated test databases.

## Phase 7

- Added local move coaching with two explanation levels, optional hints, explicit challenge reveals and verified tactical replies.
- Added opt-in Gemini and Ollama teaching plans behind a typed API with server-only credentials, caching, usage limits and deadlines.
- Added role-based move validation, immediate local fallback and regression tests for invented claims, conflicting moves, stale replies and provider outages.
- Documented provider setup, privacy, the coaching contract and manual checks.

## Phase 6

- Added opt-in ML assistance for adaptive games. The browser extracts opening statistics and keeps the optional long-term rating local.
- Added validated FastAPI predictions from the pinned January model, with version, uncertainty, timing and automatic heuristic fallback.
- Added parity, outage and lifecycle tests plus a paired controller simulation and latency measurements.

## Phase 5

- Added a locked offline PGN and PGN.zst preparation pipeline with identity separation, duplicate filtering and Stockfish opening features.
- Trained Ridge and Huber regressors against statistical and loss-based baselines. Reserved separate validation, calibration and test games.
- Saved versioned numeric JSON, feature schemas and run metadata locally. Added a model card and a reproducible experiment report using 326 Lichess games.
- Added leakage, feature, artifact and interval tests to root verification and CI. Gameplay and API behavior remain unchanged.

## Phase 4

- Added opt-in adaptive computer play with a rolling, confidence-weighted estimate and bounded target changes.
- Added seeded selection among legal Stockfish lines with controlled forgiveness, draw checks and mate safeguards.
- Added per-game difficulty history with reasons, confidence and search settings. Fixed play remains the default.
- Added a reproducible fixed versus adaptive simulation, controller and recovery tests, and real-worker browser coverage.

## Phase 3

- Added an independent move evaluation workspace and a separate browser analysis worker.
- Added a White-perspective evaluation bar, move grades, centipawn loss, mate handling, estimated win chance changes and search confidence.
- Added verified tactical labels and optional arrows on diagrams of the position before each move.
- Added progressive PGN analysis, retry and cancellation, plus scoring and browser regression tests.

## Phase 2

- Added the reusable UCI engine adapter and a locally served Stockfish 19 Lite WASM worker.
- Added fixed difficulty, move time and player color controls while preserving local play.
- Added loading and thinking states, retry and local fallback, stale search protection and browser unload warnings.
- Added engine and controller tests, real worker browser tests and a repeatable latency benchmark.

## Phase 1

- Added same-device two-player chess at / and moved service checks to /status.
- Added an independent chess-core workspace for move validation, notation, custom positions, game history and results.
- Added pointer, touch and keyboard play, move highlights, board rotation, promotion selection and game controls.
- Added single-game PGN import and download, FEN loading, rules regression tests and Chromium gameplay coverage.

## Phase 0

- Initialized the pnpm and uv environments with locked dependencies.
- Added a responsive Next.js status page and typed FastAPI liveness endpoint.
- Added local verification commands, browser and service smoke tests, and GitHub Actions configuration.
- Recorded architecture decisions, development instructions and the twelve-phase roadmap.
