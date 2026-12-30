# ChessMind roadmap

Work in phase order. Check items only after verification. Read [AGENTS.md](AGENTS.md) for design and evidence requirements.

## Phase 0 — Foundation and architecture

- [x] Review project requirements.
- [x] Inspect reference repositories where accessible.
- [x] Define application architecture.
- [x] Initialize the monorepo.
- [x] Configure package management.
- [x] Initialize the frontend and backend.
- [x] Set up formatting, linting and type checking.
- [x] Configure basic CI.
- [x] Create environment configuration.
- [x] Add development scripts.
- [x] Create architecture documentation.
- [x] Create AGENTS.md with permanent engineering instructions.
- [x] Create ROADMAP.md with phase checklists.
- [x] Create a professional initial README.
- [x] Verify that the frontend and backend start successfully.
- [x] Add meaningful smoke tests.

## Phase 1 — Chess gameplay

- [x] Implement a responsive interactive chessboard.
- [x] Support click-to-move and drag-and-drop.
- [x] Highlight legal moves.
- [x] Highlight the previous move.
- [x] Allow board orientation changes.
- [x] Implement all standard chess rules.
- [x] Add move history.
- [x] Implement PGN export and import.
- [x] Implement FEN loading.
- [x] Add new game, resign and game result controls.
- [x] Implement promotion selection.
- [x] Implement local two-player gameplay.
- [x] Test chess rules and edge cases.

## Phase 2 — Stockfish integration

- [x] Implement a reusable chess engine adapter.
- [x] Integrate Stockfish WASM inside a Web Worker.
- [x] Implement the UCI protocol lifecycle.
- [x] Support configurable search limits.
- [x] Support MultiPV analysis.
- [x] Implement fixed-strength computer opponents.
- [x] Add engine initialization and loading states.
- [x] Implement cancellation and stale-result protection.
- [x] Allow the player to choose white, black or random.
- [x] Ensure the interface remains responsive.
- [x] Benchmark engine response times on available hardware.

## Phase 3 — Move analysis

- [x] Evaluate player moves objectively.
- [x] Normalize evaluations to a consistent perspective.
- [x] Implement centipawn loss calculations.
- [x] Handle mate scores correctly.
- [x] Estimate win probability changes.
- [x] Implement transparent move classifications.
- [x] Identify better alternatives.
- [x] Display evaluation bars.
- [x] Add move quality indicators.
- [x] Add optional board arrows for alternatives.
- [x] Implement basic verified tactical motifs.
- [x] Document the classification algorithm.
- [x] Add regression tests using known chess positions.

## Phase 4 — Heuristic adaptive opponent

- [x] Implement an independent adaptive difficulty controller.
- [x] Create a rolling performance estimator.
- [x] Implement confidence-aware difficulty adjustment.
- [x] Add smoothing and adjustment boundaries.
- [x] Account for forced and obvious moves.
- [x] Implement configurable candidate move selection.
- [x] Introduce controlled forgiveness.
- [x] Avoid unrealistic random blunders.
- [x] Support reproducible seeded simulations.
- [x] Track the opponent difficulty throughout the game.
- [x] Explain why each adjustment occurred.
- [x] Compare fixed and adaptive opponent behaviour.

## Phase 5 — ML dataset and training

- [x] Design a reproducible dataset preparation pipeline.
- [x] Support appropriately licensed public chess game datasets.
- [x] Support user-provided PGN files.
- [x] Filter invalid and unsuitable games.
- [x] Document inclusion and exclusion criteria.
- [x] Extract relevant chess performance features.
- [x] Prevent target leakage and future-information leakage.
- [x] Split datasets by player identity where appropriate.
- [x] Include an independent held-out evaluation set.
- [x] Implement simple statistical baselines.
- [x] Train candidate regression or classification models.
- [x] Evaluate MAE, RMSE and rating-band performance.
- [x] Evaluate uncertainty where practical.
- [x] Compare model performance with heuristic baselines.
- [x] Save feature schemas, model versions and training metadata.
- [x] Produce a model card and experiment report.

Do not fabricate datasets or training results.

Do not download extremely large datasets automatically.

Start with a manageable, representative sample.

Document how to reproduce larger experiments separately.

## Phase 6 — ML-powered adaptation

- [x] Expose model inference through FastAPI.
- [x] Validate inference inputs and outputs.
- [x] Integrate ML predictions with the adaptive controller.
- [x] Combine current performance and long-term player estimates.
- [x] Use model confidence appropriately.
- [x] Implement request timeouts.
- [x] Implement heuristic fallback.
- [x] Track inference latency.
- [x] Add model version transparency.
- [x] Compare heuristic and ML-driven adaptation.
- [x] Verify that an unavailable backend cannot break gameplay.

## Phase 7 — AI coaching

- [x] Implement a provider-independent coaching service.
- [x] Integrate Gemini using server-side credentials.
- [x] Support optional Ollama integration.
- [x] Define structured coaching response schemas.
- [x] Supply verified chess facts to the model.
- [x] Generate concise feedback after player moves.
- [x] Explain stronger alternatives.
- [x] Explain tactical threats and missed opportunities.
- [x] Support beginner and intermediate explanations.
- [x] Add optional hints.
- [x] Avoid revealing answers automatically in challenge mode.
- [x] Validate model-generated references to moves.
- [x] Add caching, request limits and timeouts.
- [x] Provide deterministic fallback explanations.
- [x] Ensure coaching requests never block game progression.
- [x] Add tests for hallucinations and conflicting suggestions.

## Phase 8 — Player profiling and memory

- [x] Implement database migrations.
- [x] Store games and move-level analysis.
- [x] Store rating and adaptation history.
- [x] Track recurring tactical mistakes.
- [x] Analyze opening, middlegame and endgame performance.
- [x] Track piece-specific weaknesses.
- [x] Identify time-pressure mistakes where data supports it.
- [x] Build cross-game player profiles.
- [x] Track historical improvement.
- [x] Avoid making claims from insufficient evidence.
- [x] Support data export and deletion.
- [x] Keep private player data local by default.

## Phase 9 — Dashboard and training

- [x] Create a professional player dashboard.
- [x] Add rating progression charts.
- [x] Add accuracy trends.
- [x] Add recurring weakness summaries.
- [x] Display game history.
- [x] Implement complete game review.
- [x] Allow navigation through previous positions.
- [x] Generate training positions from previous mistakes.
- [x] Support replaying missed opportunities.
- [x] Add personalized recommendations.
- [x] Introduce configurable opponent personalities.

## Phase 10 — Benchmarks and quality

- [x] Create automated chess position regression tests.
- [x] Create adaptive controller simulations.
- [x] Run fixed versus adaptive comparisons.
- [x] Evaluate player skill prediction accuracy.
- [x] Measure difficulty volatility.
- [x] Measure engine and API latency.
- [x] Measure coaching factual accuracy.
- [x] Test failure recovery.
- [x] Test low-resource configurations.
- [x] Run accessibility checks.
- [x] Run responsive layout tests.
- [x] Run end-to-end gameplay tests.
- [x] Document actual benchmark methodology and results.
- [x] Clearly distinguish simulations from human user studies.

## Phase 11 — Release and open source

- [x] Prepare production builds.
- [x] Create Docker configuration.
- [x] Document local installation.
- [x] Document deployment options.
- [x] Complete API documentation.
- [x] Complete architecture diagrams.
- [x] Complete algorithm documentation.
- [x] Add contribution guidelines.
- [x] Add issue templates.
- [x] Add a pull request template.
- [x] Document dependency licenses and attribution.
- [x] Review licensing requirements before selecting a
      project license.
- [x] Create screenshots using the actual application.
- [x] Prepare a release checklist.
- [x] Produce a professional GitHub README.
- [x] Verify clean installation from a fresh checkout.

[Local verification](docs/release/local.md) covered a fresh local clone with the Phase 11 files applied, cached locked installs, the production build and isolated API. Compose validation and an offline scratch build verified configuration and build inputs. Full container runs remain unverified because the base images were unavailable locally.

See the [release checklist](docs/release/checklist.md) and [license review](docs/release/licenses.md). Project licensing, distribution and deployment remain owner decisions.

Do not publish, deploy, push to a remote repository or expose
services publicly without explicit authorization.
