# ChessMind

**An adaptive chess opponent that grows with you.**

ChessMind aims to challenge players at their current level, explain mistakes using verified analysis and track improvement across games. Victories should come from good play. The opponent must never throw a game.

**Adaptive opponent.** Choose **Play computer**, select **Adaptive**, pick a starting level and start a game. Select the target below Stockfish to inspect recent move quality, confidence, adjustments and reply settings. The [controller](docs/algorithms/adaptive-difficulty.md) uses your live moves in this game. A new game or import resets the estimate.

**Move coach.** Choose Beginner or Intermediate for feedback after each analyzed player move. Use **Hint** for a clue or **Challenge** to hide answers until requested. Coaching works locally. To let Gemini or Ollama select a teaching approach and practice tip, [configure the API](docs/development/setup.md#optional-ai-coach) and enable **Share move facts with AI**. See [how feedback stays grounded](docs/algorithms/coaching.md).

**Live move analysis.** Play a move or import a game. Select a graded move in history to inspect the score change, centipawn loss, estimated win chance change and verified tactics. When a stronger alternative is available, toggle its arrow on the pre-move diagram. Positive evaluation scores favor White. See [move classification](docs/algorithms/move-classification.md) for assumptions and limitations.

Select **Play computer**, choose White, Black or Random, select a level and move time, then start. The single-threaded Stockfish 19 Lite worker runs on your device. [Fixed and adaptive play](docs/algorithms/opponent-selection.md) use uncalibrated levels. Fixed remains the default. Run `pnpm simulate` for a reproducible comparison using synthetic moves.

Play by tapping, clicking, dragging or using the keyboard. Flip the board, choose promotions, inspect move history and import a FEN position or a single PGN game. Export PGN before refreshing or leaving the game. Moves stay in browser memory unless you save them.

**Local profile.** [Prepare the database](docs/development/setup.md#local-profile), run both services and choose **Profile** after a finished game. Save your side, export all games and statistics as JSON, or delete the saved profile. See [evidence rules](docs/algorithms/player-rating.md#local-player-history).

## Run locally

Use Node 22.22.1, pnpm 10.34.10, Python 3.14.4 and uv 0.14.0. See [setup](docs/development/setup.md) for installation and configuration.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [ChessMind](http://127.0.0.1:3000). For keyboard play, tab into the board, navigate with arrow keys, select both squares using Enter or Space and press Escape to cancel selection. See the [manual checks](docs/development/testing.md#local-play).

The API is optional for play. For [system status](http://127.0.0.1:3000/status), run `uv sync --project apps/api --locked` and `pnpm api` in a second terminal. The [API explorer](http://127.0.0.1:8000/docs) describes health, inference and coaching.

**Experimental ML assistance.** Run both services. Choose **Play computer**, **Adaptive**, then **ML assistance**. Optionally enter your long-term Lichess rating. After ten full moves, the browser sends ten opening statistics to the configured API. Your rating and game history stay local. Select the difficulty target to inspect the estimate, uncertainty and timing. If estimation fails, adaptive play continues. See the [comparison](benchmarks/README.md#assisted-adaptation).

## Offline rating research

The [training guide](ml/README.md) explains how to prepare rated PGNs and compare rating estimates using Stockfish opening analysis. The [experiment report](benchmarks/opening-rating.md) covers held-out errors and uncertainty. Adaptive play defaults to the heuristic controller.

## Explore the project

- [Architecture and reference review](docs/architecture/overview.md) · [Data flow](docs/architecture/data-flow.md) · [API contract](docs/api/overview.md)
- [Vision and engineering rules](AGENTS.md) · [Roadmap](ROADMAP.md) · [Change history](CHANGELOG.md)
- [Testing](docs/development/testing.md) · [Contributing](CONTRIBUTING.md) · [Research](ml/README.md) · [Benchmarks](benchmarks/README.md)

A project license has yet to be selected. Review dependencies and distribution obligations before release.
