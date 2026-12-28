# Architecture

## Implemented in Phase 0

The pnpm workspace owns web development and root commands. uv isolates the Python service under apps/api. Each ecosystem has its own lockfile. Next.js renders the status page on demand, using a server-only environment value for API discovery. The page remains usable when the service is down. FastAPI supplies a typed, stateless liveness response. This arrangement exercises the process boundary without browser CORS settings, a database or secrets.

The monorepo keeps product code, contracts, experiments and tests reviewable together. Add modules as responsibilities appear. See [data flow](data-flow.md) for the current request path.

## Phase 1 local play

The root route hosts a client game. Diagnostics live at /status and open separately to preserve the active game. The TypeScript chess-core package wraps chess.js without importing UI or network code. It owns legal moves, SAN and UCI history, FEN validation, PGN replay and results. The web feature owns a per-table Zustand store, orientation, selection and modal controls. Native square buttons with react-chessboard piece renderers keep arrow-key navigation, accessible labels, pointer capture and touch input on the same move path.

Game history starts with the supplied FEN or standard position. Repetition keys include piece placement, turn, castling rights and legal en passant availability. Three occurrences or 100 half-moves without a pawn move or capture permit a draw claim, including by declaring a qualifying legal move. Five occurrences or 150 half-moves trigger an automatic draw. Checkmate takes precedence. Stalemate and insufficient material use chess.js detection.

PGN import accepts one main line up to 100,000 characters. Replay checks legal moves and terminal results before replacing the current game. FEN validation checks syntax, kings, castling and en passant consistency without proving historical reachability. FEN cannot restore earlier repetitions. Exported PGN preserves the score. Imported non-board finishes show a generic result because the termination reason may be unknown. Variations and annotation fidelity are outside this phase.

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
