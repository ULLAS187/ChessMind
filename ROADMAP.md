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

- [ ] Implement a responsive interactive chessboard.
- [ ] Support click-to-move and drag-and-drop.
- [ ] Highlight legal moves.
- [ ] Highlight the previous move.
- [ ] Allow board orientation changes.
- [ ] Implement all standard chess rules.
- [ ] Add move history.
- [ ] Implement PGN export and import.
- [ ] Implement FEN loading.
- [ ] Add new game, resign and game result controls.
- [ ] Implement promotion selection.
- [ ] Implement local two-player gameplay.
- [ ] Test chess rules and edge cases.

## Phase 2 — Stockfish integration

- [ ] Implement a reusable chess engine adapter.
- [ ] Integrate Stockfish WASM inside a Web Worker.
- [ ] Implement the UCI protocol lifecycle.
- [ ] Support configurable search limits.
- [ ] Support MultiPV analysis.
- [ ] Implement fixed-strength computer opponents.
- [ ] Add engine initialization and loading states.
- [ ] Implement cancellation and stale-result protection.
- [ ] Allow the player to choose white, black or random.
- [ ] Ensure the interface remains responsive.
- [ ] Benchmark engine response times on available hardware.

## Phase 3 — Move analysis

- [ ] Evaluate player moves objectively.
- [ ] Normalize evaluations to a consistent perspective.
- [ ] Implement centipawn loss calculations.
- [ ] Handle mate scores correctly.
- [ ] Estimate win probability changes.
- [ ] Implement transparent move classifications.
- [ ] Identify better alternatives.
- [ ] Display evaluation bars.
- [ ] Add move quality indicators.
- [ ] Add optional board arrows for alternatives.
- [ ] Implement basic verified tactical motifs.
- [ ] Document the classification algorithm.
- [ ] Add regression tests using known chess positions.

## Phase 4 — Heuristic adaptive opponent

- [ ] Implement an independent adaptive difficulty controller.
- [ ] Create a rolling performance estimator.
- [ ] Implement confidence-aware difficulty adjustment.
- [ ] Add smoothing and adjustment boundaries.
- [ ] Account for forced and obvious moves.
- [ ] Implement configurable candidate move selection.
- [ ] Introduce controlled forgiveness.
- [ ] Avoid unrealistic random blunders.
- [ ] Support reproducible seeded simulations.
- [ ] Track the opponent difficulty throughout the game.
- [ ] Explain why each adjustment occurred.
- [ ] Compare fixed and adaptive opponent behaviour.

## Phase 5 — ML dataset and training

- [ ] Design a reproducible dataset preparation pipeline.
- [ ] Support appropriately licensed public chess game datasets.
- [ ] Support user-provided PGN files.
- [ ] Filter invalid and unsuitable games.
- [ ] Document inclusion and exclusion criteria.
- [ ] Extract relevant chess performance features.
- [ ] Prevent target leakage and future-information leakage.
- [ ] Split datasets by player identity where appropriate.
- [ ] Include an independent held-out evaluation set.
- [ ] Implement simple statistical baselines.
- [ ] Train candidate regression or classification models.
- [ ] Evaluate MAE, RMSE and rating-band performance.
- [ ] Evaluate uncertainty where practical.
- [ ] Compare model performance with heuristic baselines.
- [ ] Save feature schemas, model versions and training metadata.
- [ ] Produce a model card and experiment report.

Do not fabricate datasets or training results.

Do not download extremely large datasets automatically.

Start with a manageable, representative sample.

Document how to reproduce larger experiments separately.

## Phase 6 — ML-powered adaptation

- [ ] Expose model inference through FastAPI.
- [ ] Validate inference inputs and outputs.
- [ ] Integrate ML predictions with the adaptive controller.
- [ ] Combine current performance and long-term player estimates.
- [ ] Use model confidence appropriately.
- [ ] Implement request timeouts.
- [ ] Implement heuristic fallback.
- [ ] Track inference latency.
- [ ] Add model version transparency.
- [ ] Compare heuristic and ML-driven adaptation.
- [ ] Verify that an unavailable backend cannot break gameplay.

## Phase 7 — AI coaching

- [ ] Implement a provider-independent coaching service.
- [ ] Integrate Gemini using server-side credentials.
- [ ] Support optional Ollama integration.
- [ ] Define structured coaching response schemas.
- [ ] Supply verified chess facts to the model.
- [ ] Generate concise feedback after player moves.
- [ ] Explain stronger alternatives.
- [ ] Explain tactical threats and missed opportunities.
- [ ] Support beginner and intermediate explanations.
- [ ] Add optional hints.
- [ ] Avoid revealing answers automatically in challenge mode.
- [ ] Validate model-generated references to moves.
- [ ] Add caching, request limits and timeouts.
- [ ] Provide deterministic fallback explanations.
- [ ] Ensure coaching requests never block game progression.
- [ ] Add tests for hallucinations and conflicting suggestions.

## Phase 8 — Player profiling and memory

- [ ] Implement database migrations.
- [ ] Store games and move-level analysis.
- [ ] Store rating and adaptation history.
- [ ] Track recurring tactical mistakes.
- [ ] Analyze opening, middlegame and endgame performance.
- [ ] Track piece-specific weaknesses.
- [ ] Identify time-pressure mistakes where data supports it.
- [ ] Build cross-game player profiles.
- [ ] Track historical improvement.
- [ ] Avoid making claims from insufficient evidence.
- [ ] Support data export and deletion.
- [ ] Keep private player data local by default.

## Phase 9 — Dashboard and training

- [ ] Create a professional player dashboard.
- [ ] Add rating progression charts.
- [ ] Add accuracy trends.
- [ ] Add recurring weakness summaries.
- [ ] Display game history.
- [ ] Implement complete game review.
- [ ] Allow navigation through previous positions.
- [ ] Generate training positions from previous mistakes.
- [ ] Support replaying missed opportunities.
- [ ] Add personalized recommendations.
- [ ] Introduce configurable opponent personalities.

## Phase 10 — Benchmarks and quality

- [ ] Create automated chess position regression tests.
- [ ] Create adaptive controller simulations.
- [ ] Run fixed versus adaptive comparisons.
- [ ] Evaluate player skill prediction accuracy.
- [ ] Measure difficulty volatility.
- [ ] Measure engine and API latency.
- [ ] Measure coaching factual accuracy.
- [ ] Test failure recovery.
- [ ] Test low-resource configurations.
- [ ] Run accessibility checks.
- [ ] Run responsive layout tests.
- [ ] Run end-to-end gameplay tests.
- [ ] Document actual benchmark methodology and results.
- [ ] Clearly distinguish simulations from human user studies.

## Phase 11 — Release and open source

- [ ] Prepare production builds.
- [ ] Create Docker configuration.
- [ ] Document local installation.
- [ ] Document deployment options.
- [ ] Complete API documentation.
- [ ] Complete architecture diagrams.
- [ ] Complete algorithm documentation.
- [ ] Add contribution guidelines.
- [ ] Add issue templates.
- [ ] Add a pull request template.
- [ ] Document dependency licenses and attribution.
- [ ] Review licensing requirements before selecting a
      project license.
- [ ] Create screenshots using the actual application.
- [ ] Prepare a release checklist.
- [ ] Produce a professional GitHub README.
- [ ] Verify clean installation from a fresh checkout.

Do not publish, deploy, push to a remote repository or expose
services publicly without explicit authorization.
