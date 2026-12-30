# Architecture

## Runtime boundaries

```mermaid
flowchart TB
    subgraph Browser
        UI[Board and game store] <--> Core[Chess rules]
        UI <--> Engine[Stockfish WASM workers]
        Engine --> Grading[Move evaluation]
        Grading --> Adaptive[Adaptive controller]
        Adaptive --> UI
        Grading --> Feedback[Local coach]
        Feedback --> UI
        Review[Dashboard and practice] --> Core
    end
    subgraph LocalMachine[Local services]
        Web[Next.js on 127.0.0.1 port 3000]
        API[FastAPI on 127.0.0.1 port 8000]
        Web <-->|HTTP| API
        API <-->|Profile only| DB[(SQLite)]
        Model[Numeric opening model] --> API
    end
    UI <-->|Assets, optional inference and explicit saves| Web
    Review <-->|Profile export| Web
    Feedback <-->|Move facts and validated plans| Web
    API -.->|Optional provider| Provider[Local Ollama or cloud Gemini]
```

The default configuration keeps play and coaching on the local machine. Cloud coaching requires explicit API configuration. Only the API needs provider credentials or database access. Training runs separately under [ml](../../ml/README.md). The production API loads coefficients without a training runtime. See [data flow](data-flow.md) and [production options](../release/local.md).

## Phase 0 service check

The pnpm workspace owns web development and root commands. uv isolates the Python service under apps/api. Each ecosystem has its own lockfile. Next.js renders the status page on demand, using a server-only environment value for API discovery. The page remains usable when the service is down. FastAPI supplies a typed, stateless liveness response. This arrangement exercises the process boundary without browser CORS settings, a database or secrets.

The monorepo keeps product code, contracts, experiments and tests reviewable together. Add modules as responsibilities appear. See [data flow](data-flow.md) for the current request path.

## Phase 1 local play

The root route hosts a client game. Diagnostics live at /status and open separately to preserve the active game. The TypeScript chess-core package wraps chess.js without importing UI or network code. It owns legal moves, SAN and UCI history, FEN validation, PGN replay and results. The web feature owns a per-table Zustand store, orientation, selection and modal controls. Native square buttons with react-chessboard piece renderers keep arrow-key navigation, accessible labels, pointer capture and touch input on the same move path.

Game history starts with the supplied FEN or standard position. Repetition keys include piece placement, turn, castling rights and legal en passant availability. Three occurrences or 100 half-moves without a pawn move or capture permit a draw claim, including by declaring a qualifying legal move. Five occurrences or 150 half-moves trigger an automatic draw. Checkmate takes precedence. Stalemate and insufficient material use chess.js detection.

PGN import accepts one main line up to 100,000 characters. Replay checks legal moves and terminal results before replacing the current game. FEN validation checks syntax, kings, castling and en passant consistency without proving historical reachability. En passant requires an empty origin square and a zero halfmove clock. Both counters must be safe integers. FEN cannot restore earlier repetitions. Exported PGN preserves the score. Imported non-board finishes show a generic result because the termination reason may be unknown. Variations and annotation fidelity are outside this phase.

## Phase 2 engine integration

The independent TypeScript package `@chessmind/engine` accepts a worker factory. Its `Engine` interface exposes initialization, search and cancellation without React, Zustand, FastAPI or chessboard imports. The adapter enforces one outstanding transaction. It waits for `uciok`, sends `ucinewgame` and `isready`, then waits for `readyok`. The default watchdog allows ten seconds for startup and ten seconds beyond the requested search time.

A search sends Skill Level, MultiPV, the initial FEN, the full UCI move list and the search limits. The adapter accepts integer skill 0–20, MultiPV 1–32, time 1–30,000 ms and optional depth 1–128. It keeps the latest line per rank with raw UCI depth, score unit, signed value and principal variation. Different ranks can have different depths. The result exposes the engine's chosen move separately. Fixed mode requests three lines and plays only the reported bestmove after matching it against legal moves, including promotions. A position with fewer legal replies can return fewer lines.

The fixed controller assigns Casual, Club and Expert to skills 0, 10 and 20. It samples Random once per new game. The game setup always starts adaptive play with an 800 ms search limit. Club is the default starting level. Fixed settings remain available to internal tests and simulations. These are product settings without Elo calibration. Search outcomes can vary with timing and Stockfish skill selection.

A new game, successful import, retry or local fallback changes the game identifier. The controller unsubscribes and terminates the old worker. Termination interrupts single-threaded WASM even during a blocking search. Results must still match the active game identifier and position snapshot. A timeout, worker error or illegal reply offers retry or local play with the same position. A finished game terminates the worker. Imports retain the selected opponent and side. Computer games allow draw claims, while mutual agreement is reserved for local games.

## Phase 3 move analysis

The TypeScript workspace `@chessmind/evaluation` consumes the engine interface and chess-core position snapshots. It converts engine scores to White's perspective, estimates mover-relative losses and classifies each move. Chess core records both FEN endpoints and verifies principal moves and tactical motifs. The UCI adapter ignores diagnostic strings, score bounds and malformed numeric fields to preserve the last exact variation.

The browser creates a separate Stockfish worker for analysis on the first move or a nonterminal custom starting position. Chess core resolves a terminal FEN without worker startup. A single queue processes one search at a time, gives recent moves priority and reuses adjacent scores by ply within the same game. Each new ply enters a stack once. An imported main line fills in from the end. New moves can arrive while a search is running. Each score stays attached to its own ply. Replacing a game, retrying or leaving the page cancels the old connection. An ended game releases the analysis worker after completing pending reports.

Analysis failures leave the game and playing worker operational. Retry starts a new analysis pass. Live reports and scores stay in browser memory until an explicit profile save. The summary follows the latest human move in computer play and the latest move in local play. Both sides remain inspectable in history. The optional alternative diagram uses the board before that move and cannot alter play. See [scoring and confidence](../algorithms/move-classification.md).

## Phase 4 adaptive opponent

The standalone TypeScript package `@chessmind/adaptive-engine` takes move evidence and legal candidates as data. It owns the [rolling estimate](../algorithms/adaptive-difficulty.md), target limits, search settings and [seeded selection](../algorithms/opponent-selection.md). It has no runtime dependencies.

The web match store holds one optional session. Its bridge joins analysis reports to live human plies and filters engine candidates using chess core. The computer controller snapshots the target before each search. Reports arriving mid-search affect future replies only. The difficulty panel reads the session's adjustment and decision history. Fixed and local games keep no adaptive session.

## Offline rating research

The isolated Python project in `ml/` owns PGN sampling, feature extraction, training and evaluation. It runs the existing pinned single-threaded Stockfish loader as a local UCI process through Node. No browser, API process, database or network connection participates in training. A depth limit and fresh engine state make the reference experiment repeatable. The online move grader keeps its own time budget and mate handling.

The [model card](../../ml/MODEL_CARD.md) describes the numeric artifact and its limits. Only the research tooling writes artifacts. Research dependencies stay separate from the API environment.

## System boundaries

| Owner                    | Responsibility                                                     | First phase |
| ------------------------ | ------------------------------------------------------------------ | ----------- |
| apps/web                 | Presentation, controls, accessible responsive layout               | 0           |
| apps/api                 | HTTP contracts and optional Python services                        | 0           |
| packages/chess-core      | Legal game state, notation, outcomes via chess.js                  | 1           |
| packages/engine          | UCI adapter and cancellable Stockfish WASM worker                  | 2           |
| packages/evaluation      | Perspective normalization, quality and verified alternatives       | 3           |
| packages/adaptive-engine | Pure rolling estimator, bounded adjustments and seeded selection   | 4           |
| ml                       | Reproducible dataset preparation, training and evaluation          | 5           |
| API inference            | Validated model input, confidence and version                      | 6           |
| API coaching             | Grounded provider feedback and fallback                            | 7           |
| API profiles             | SQLAlchemy, Alembic, local SQLite and PostgreSQL-compatible schema | 8           |
| Web dashboard            | Review, progress and training from real games                      | 9           |

Keep typed contracts near their owner. Extract shared types when multiple consumers need them. The controller accepts data and configuration without importing React, storage, providers or inference clients. The browser owns the game loop so a backend outage cannot block play. Discard obsolete worker responses after reset. Offer explicit retry on engine failure.

## Reference review

Reviewed public documentation and selected implementation files. No source, layouts or assets were imported.

- [ChessMind_AI at ce8ba40](https://github.com/reyyishreyas/ChessMind_AI/tree/ce8ba40) describes offline analysis and profiling. Its lib/adaptive-ai.ts imports engine and evaluation details. Keep scorer outputs explicit at the new controller boundary.
- [wop at c885496](https://github.com/jayakeerthy-nj/wop/tree/c885496) has similar adaptive types and a setup path involving local environment configuration. Keep the initial local run independent of hosted accounts and distinguish player history from difficulty.
- [Chesskit at 9622d50](https://github.com/GuillaumeSD/Chesskit/tree/9622d50) checks WASM support and shuts down late engines in src/hooks/useEngine.ts. Plan for cancellation inside a reusable adapter. Review used the README, repository tree and hook after stopping a large checkout.

These observations guide independent implementation. Check provenance and licenses before redistributing any third-party material.

## Report publication and history rendering

Each analysis connection owns an append-only log keyed by ply. Each published snapshot captures the insertion count. Its lookup hides later reports even when the worker scores plies out of order. A retry or new game creates a fresh log. Snapshot creation takes constant work. Rendering the full move list and sending the engine the position history still scale with game length.

The adaptive dialog builds its history only while open. It reuses the sorted events until the adjustment or reply list changes.

## Optional model assistance

The API owns a reviewed copy of the January numeric artifact in `apps/api/app/opening.json`. It verifies the content fingerprint, schema, depth and expected version on each prediction. Updating it requires reviewing the model card, updating both version checks and rerunning parity tests. The API has no training runtime dependency.

The browser owns feature extraction, deadlines and response validation. The standalone controller accepts a numeric skill signal. It keeps move quality separate from rating. Stockfish still supplies every candidate move. See [data flow](data-flow.md#assisted-games) and the [API contract](../api/overview.md).

## Move coaching

The browser owns deterministic explanations, hint visibility and the final validation of move references. The FastAPI service accepts structured reports and returns teaching plans through a provider-independent interface. The Gemini and Ollama adapters own credentials, provider requests and response decoding. The service bounds provider usage and caches validated plans in memory.

Coaching reads analysis reports without writing to the match store. No coaching result can make a move, change a grade or adjust difficulty. See [grounding and automatic feedback](../algorithms/coaching.md).

## Phase 8 local profiles

The API separates HTTP handling (`profile_routes.py`), Pydantic contracts (`records.py`), SQLAlchemy Core persistence (`storage.py`) and pure aggregation (`profile.py`). Alembic revision 0001 uses portable integer, string and JSON columns. Each immutable game includes ordered plies and optional adaptation events in one JSON document. The unique game identifier prevents retries from inflating evidence. Reads rebuild profiles in memory, with cost proportional to saved history. Only SQLite has been tested. The [profile contract](../api/overview.md#local-profile) assumes one trusted local user.

## Phase 9 dashboard and training

The game header opens `/dashboard` in a separate tab to preserve the live match. The dashboard reads the existing loopback profile export on demand. Recharts loads on the dashboard route. Charts separate reported ratings, opening predictions and eligible move accuracy. Each chart includes a dated text list. See [measurement limits](../algorithms/player-rating.md#dashboard-measures).

The dashboard reconstructs the selected game from its starting FEN and ordered UCI moves using chess core. It compares the resulting SAN, piece, mover and board result with saved fields and checks alternatives on the original positions. An inconsistent line stops review for that game. Review uses the original saved grades. The final result can include a resignation or agreement outside the board state.

Practice uses an isolated board. A drill covers one decision and supports promotion, retry and explicit solution reveal. Matching a saved move does not prove it is uniquely best. No additional engine, cloud request or profile write is required. The export and chart data scale with the entire archive. The browser replays only the selected game.

## Phase 10 verification boundary

The [measurement suite](../../benchmarks/quality.md) uses a separate Playwright configuration with serial execution and the same isolated loopback services as browser tests. It injects the compiled UCI adapter into a test page. No benchmark route ships in the application. The test process reads local holdout labels and computes aggregate errors. The inference endpoint receives opening features only. The controller simulation stays independent of React, database, browser and API.
