# ChessMind engineering guide

Read this file and [ROADMAP.md](ROADMAP.md) at the start of each phase. Work only on the authorized phase. The roadmap holds the full acceptance checklists. Confirm current behavior against code and tests. Stop at the phase boundary and report results.

ChessMind is an independent project intended for open-source contributors, players, technical portfolios and reproducible research. Keep implementation and branding original. See [architecture](docs/architecture/overview.md) for the reference review and [setup](docs/development/setup.md) for commands. Preserve the original working.md and sys_architecture.md design sketches.

## Vision

**An adaptive chess opponent that grows with you.**

ChessMind is an AI-powered adaptive chess opponent and personalized
chess training platform.

The opponent should dynamically adjust its playing strength
according to the player's demonstrated performance throughout
a game.

The objective is to create a worthy rival that challenges,
teaches and improves the player while keeping victories meaningful.

### The opponent should

- Start at an appropriate difficulty.
- Analyze every player move.
- Estimate current player performance.
- Gradually adjust its playing strength.
- Recognize when a player is struggling.
- Apply controlled forgiveness where appropriate.
- Increase the challenge when the player performs consistently well.
- Identify tactical and positional mistakes.
- Explain mistakes in understandable language.
- Suggest stronger alternatives.
- Remember recurring weaknesses across games.
- Provide measurable evidence of player improvement.
- Allow players to win through genuinely good play.

The opponent must never deliberately throw a game to guarantee
a player's victory.

## Engineering standards

### Follow these principles throughout development

- Clean architecture.
- Separation of concerns.
- Modular, reusable packages.
- Explicit and typed interfaces.
- Strict TypeScript.
- Python type annotations.
- Maintainable code with meaningful naming.
- Small, focused functions.
- Minimal unnecessary dependencies.
- Reproducible development environments.
- Deterministic behaviour wherever practical.
- Testable business logic.
- Responsive and accessible interfaces.
- Graceful error handling.
- Secure management of secrets.
- Local-first development.
- Progressive enhancement.
- Avoid premature abstraction.
- Avoid overengineering.
- Document important architectural decisions.

Do not create fake implementations, fabricated ML metrics,
non-functional buttons or hardcoded demonstration results.

Every feature presented as complete must be functional and tested.

## Target stack by phase

Install dependencies when their first real consumer arrives. Review official compatibility guidance and dependency licenses, then lock the resolution.

### Frontend

- Next.js using App Router
- React
- TypeScript in strict mode
- Tailwind CSS
- shadcn/ui
- react-chessboard or another justified compatible chessboard
- chess.js
- Zustand
- Recharts
- Lucide React

### Chess engine

- Stockfish running through WebAssembly
- Web Workers for engine computation
- UCI-compatible engine abstraction

### Backend

- Python
- FastAPI
- Pydantic
- SQLAlchemy
- Alembic
- SQLite for local development
- PostgreSQL compatibility for future deployment

### Machine learning

- NumPy
- Pandas
- Scikit-learn
- XGBoost or LightGBM where justified
- python-chess
- Joblib or an appropriate safe model artifact format

### AI coaching

- Gemini as the first cloud provider
- Optional Ollama local provider
- Provider-independent coaching interface
- Deterministic fallback feedback

### Development tooling

- pnpm workspaces
- uv for Python dependency management
- ESLint
- Prettier
- Ruff
- pytest
- Vitest
- Playwright
- Docker
- GitHub Actions

Verify compatible stable dependency versions using official
documentation before installation.

Lock dependency versions and document prerequisites.

Avoid introducing additional infrastructure unless there is
a clear technical justification.

## System boundaries

Separate the application into the following logical systems.

### A. Chess Core

- Legal move validation
- Board state
- FEN
- PGN
- SAN and UCI notation
- Game history
- Check, checkmate and stalemate
- Draw detection
- Promotion
- Castling
- En passant
- Game result management

### B. Engine Service

- Stockfish initialization
- UCI communication
- Web Worker lifecycle
- Position evaluation
- Multiple candidate moves
- Search configuration
- Search cancellation
- Engine readiness
- Error recovery

### C. Move Evaluation

- Evaluating the position before and after a move
- Centipawn loss
- Win probability changes
- Mate score handling
- Move classifications
- Alternative moves
- Tactical motif detection
- Evaluation confidence

### D. Adaptive Engine

- Performance estimation
- Rolling move history
- Difficulty adjustment
- Opponent move selection
- Controlled forgiveness
- Difficulty smoothing
- Opponent personalities
- Adaptation explanations

### E. ML Service

- Player skill estimation
- Feature engineering
- Training
- Validation
- Inference
- Model versioning
- Confidence estimation
- Benchmarking

### F. Coaching Service

- Engine-grounded move explanations
- Alternative move explanations
- Tactical advice
- Personalized feedback
- Recurring weakness analysis
- Structured LLM responses
- Fallback feedback

### G. Player Profile Service

- Game history
- Long-term player rating
- Performance statistics
- Player weaknesses
- Improvement tracking
- Personalized recommendations

## Game design

### Maintain separate concepts for

1. Long-term player rating.
2. Current game performance estimate.
3. Target opponent difficulty.
4. Actual engine configuration.
5. Confidence in the estimated player skill.

Do not treat these values as interchangeable.

Do not represent an internal difficulty value as a verified
chess Elo rating unless it has been calibrated.

A single excellent move must not cause a large difficulty jump.

A single blunder must not cause an unrealistic difficulty drop.

Use rolling performance windows, confidence weighting,
bounded changes and smoothing.

### Consider

- Move quality
- Centipawn loss
- Position complexity
- Forced moves
- Material imbalance
- Game phase
- Time spent on moves
- Tactical opportunities
- Consistency
- Recent performance

The opponent should avoid predictable mercy.

### Examples

- A minor mistake may require no difficulty adjustment.
- A serious blunder may result in a less punishing continuation
  when reasonable alternatives exist.
- Repeated mistakes may gradually decrease difficulty.
- Consistent strong play may gradually increase difficulty.
- Forced tactical sequences must remain logically consistent.
- The opponent should defend realistically when losing.

All numerical parameters should be configurable and documented.

Treat initial thresholds as experimental assumptions.

## Authority and failure handling

Stockfish is responsible for objective chess calculation.

The ML model is responsible for estimating player strength
and other measurable performance characteristics.

The adaptive controller is responsible for deciding how the
opponent should adjust.

The LLM is responsible for communicating verified information
in natural language.

The LLM must never be the authoritative source for move legality,
position evaluation, tactical correctness or material calculations.

Every suggested chess move must be validated against the
current board state.

Every tactical claim must be supported by verified engine
analysis or deterministic chess logic.

If the LLM fails, gameplay must continue normally.

If the ML backend is unavailable, use a documented heuristic
adaptive controller.

If the chess engine fails, provide a clear recovery mechanism.

## Interface

The interface should feel like a premium, focused chess
training application.

### Design direction

- Minimal.
- Professional.
- Modern.
- Calm.
- Content-focused.
- Chessboard-first.
- Responsive.
- Dark and light theme support.
- Strong typography.
- Consistent spacing.
- Subtle animations.
- Accessible colour contrast.

Use a restrained palette with neutral backgrounds, muted
green or blue accents and natural chessboard colours.

### Avoid

- Excessive gradients.
- Neon gaming aesthetics.
- Random decorative elements.
- Unnecessary cards.
- Large marketing sections inside gameplay.
- Excessive rounded containers.
- Generic AI dashboard layouts.
- Fake statistics.
- Unnecessary animations.
- Overuse of emojis.

### Desktop gameplay layout

### Left

- Compact navigation.

### Center

- Opponent information.
- Large interactive chessboard.
- Evaluation bar.
- Player information.
- Game controls.

### Right

- Opponent difficulty.
- Move history.
- AI coaching.
- Alternative moves.
- Contextual game information.

On mobile, prioritize a large usable chessboard and move
secondary information into accessible tabs or panels.

AI feedback should normally be two to four concise sentences.

Avoid interrupting the player's concentration with modal
dialogs after every move.

## Verification

Every phase must include relevant tests.

### Test

- Chess rule correctness.
- Move notation conversion.
- FEN and PGN handling.
- Evaluation perspective.
- Mate score handling.
- Adaptive difficulty boundaries.
- Difficulty stability.
- Model feature consistency.
- API validation.
- LLM response validation.
- Engine failures.
- Network failures.
- Database persistence.
- Stale asynchronous responses.
- Game resets during engine searches.
- Multiple consecutive games.
- Responsive user interactions.

Use deterministic fixtures where possible.

Do not mark tests as passing unless they were actually run.

Report any environment limitations honestly.

## Living documents

### Maintain the following documents as development progresses

- `README.md`
- `AGENTS.md`
- `ROADMAP.md`
- `CHANGELOG.md`
- `CONTRIBUTING.md`

- `docs/architecture/overview.md`
- `docs/architecture/data-flow.md`
- `docs/algorithms/adaptive-difficulty.md`
- `docs/algorithms/move-classification.md`
- `docs/algorithms/player-rating.md`
- `docs/algorithms/opponent-selection.md`
- `docs/algorithms/coaching.md`
- `docs/development/setup.md`
- `docs/development/testing.md`
- `docs/api/overview.md`
- `ml/README.md`
- `benchmarks/README.md`

Use Mermaid diagrams where useful.

Explain algorithms, assumptions, equations, limitations and
design decisions clearly enough for another developer to
understand and reproduce them.

Keep documentation accurate to the implemented state.

## Phase workflow

Work incrementally, one phase at a time.

### For each phase

1. Read AGENTS.md and ROADMAP.md.
2. Inspect the existing implementation.
3. Identify dependencies and design decisions.
4. Create a concise implementation plan.
5. Implement the phase.
6. Write relevant tests.
7. Run linting and type checking.
8. Run tests and production builds where applicable.
9. Verify functionality.
10. Update documentation.
11. Update the roadmap.
12. Summarize changes and remaining limitations.

Do not rewrite working modules unnecessarily.

Do not silently change the agreed architecture.

Do not use placeholder implementations to satisfy acceptance
criteria.

Do not introduce features belonging to future phases unless
they are genuine dependencies of the current phase.

### At the end of every phase provide

- What was implemented.
- Important architectural decisions.
- Files and modules created or modified.
- Commands to run the application.
- Tests executed and their results.
- Known issues and limitations.
- Recommended next phase.

## Repository rules

Use apps/web and apps/api for delivery. Grow packages/chess-core, packages/engine, packages/evaluation, packages/adaptive-engine and packages/shared-types only as needed. Keep the adaptive controller usable as standalone TypeScript without React, Next.js, storage, model runtime or LLM dependencies. Keep external integrations behind typed boundaries. Separate API transport and validation from services and persistence as those appear. Keep research under ml and measurements under benchmarks.

Run the [checks](docs/development/testing.md) before claiming completion. Use deterministic fixtures and explicitly distinguish simulations from human studies. Keep secrets server-side, user data local by default and services on loopback. Never publish, deploy, push or expose services publicly without explicit permission. Review licensing before selecting a project license or distributing third-party code, engines, weights or datasets.
