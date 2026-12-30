# ChessMind

**An adaptive chess opponent that grows with you.**

Play Stockfish in your browser, see why a move changed the position, then practice the mistakes you saved. ChessMind adjusts the challenge as you play. You can inspect each adjustment and the evidence behind it.

[Quick start](#quick-start) · [How it works](#how-it-works) · [Local production](docs/release/local.md) · [Benchmarks](benchmarks/quality.md) · [Contributing](CONTRIBUTING.md)

![ChessMind in a Ruy Lopez after 6.Re1 b5 with the adaptive target, local coach and graded move history](docs/images/game.png)

## Quick start

Use Node 22.22.1 and pnpm 10.34.10. From the checkout root, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [ChessMind](http://127.0.0.1:3000) in a browser with Web Workers and WebAssembly. Select **Play computer**, choose a side, starting level and playing style, then start. Or play both sides locally. Click, drag or tap a piece. With a keyboard, tab into the board, use arrow keys, select with Enter or Space and cancel with Escape.

### Add the local API

Use Python 3.14.4 and uv 0.14.0 in a second terminal. The migration prepares SQLite for one local profile.

```sh
uv sync --project apps/api --locked
uv run --directory apps/api --locked alembic upgrade head
pnpm api
```

Check [service status](http://127.0.0.1:3000/status) and [API schemas](http://127.0.0.1:8000/docs). See [installation and configuration](docs/development/setup.md) for prerequisites, troubleshooting and optional providers.

## Try a two-move lesson

1. Start a computer game as White. Choose **Import**, paste `1. f3 e5 *` and load the PGN.
2. Play **g4**. After **Qh4#**, select **g4** in the history. Inspect the alternative on the board before the mistake.
3. With the API running, wait for grading to finish. Choose **Profile**, then **Save game**. Open the [dashboard](http://127.0.0.1:3000/dashboard) to replay the game and practice eligible mistakes.

| Analyze a missed threat                                                                       | Review the saved game                                                                   |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [![The coach shows an alternative to g4](docs/images/analysis.png)](docs/images/analysis.png) | [![Game review at checkmate after Qh4](docs/images/review.png)](docs/images/review.png) |

[Reproduce the screenshots](docs/development/testing.md#release-screenshots) using the production app and a temporary profile. Engine lines and scores may vary.

## How it works

- **Adaptive play.** The [controller](docs/algorithms/adaptive-difficulty.md) weighs up to eight recent decisions. Consistent strong play raises the target. The 0–20 scale has no Elo calibration. [Reply selection](docs/algorithms/opponent-selection.md) protects forced mates and limits variation.
- **Move analysis.** Stockfish 19 Lite runs on your device. Select a [graded move](docs/algorithms/move-classification.md) to inspect evaluations, tactics and confidence. Positive scores favor White. Select the adaptive target for the opponent's decision history.
- **Coaching.** [Beginner feedback](docs/algorithms/coaching.md) appears after analysis. The browser sends structured facts to the configured API automatically. Local mode needs no key. Enabling Gemini sends facts to a cloud provider. Ollama can run locally.
- **Optional ML assistance.** In a new standard game, ten full moves provide ten aggregate features for a [rating estimate](ml/MODEL_CARD.md). Its influence is bounded. Play continues with the heuristic if inference fails.
- **Your games.** Import one PGN or a FEN. Export PGN before leaving the page. Only explicitly saved games persist in SQLite. Export or delete the profile from **Profile**. [Progress measures](docs/algorithms/player-rating.md#local-player-history) depend on which games you save.

The API has no accounts or authentication. Keep it on loopback. The default setup needs no cloud service.

## Development

| Area                                 | Guide                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser, workers and Python services | [Architecture](docs/architecture/overview.md) · [Data flow](docs/architecture/data-flow.md) · [API examples](docs/api/overview.md)                |
| Verification                         | [Test suite](docs/development/testing.md) · [Local production and Docker](docs/release/local.md) · [Release checklist](docs/release/checklist.md) |
| Experiments                          | [Training](ml/README.md) · [Rating evaluation](benchmarks/opening-rating.md) · [Simulations and measurements](benchmarks/README.md)               |
| Project                              | [Engineering guide](AGENTS.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Contribution guide](CONTRIBUTING.md)                        |

## License and attribution

The owner has not selected a project license. Third-party components retain their own terms. See the [dependency and attribution review](docs/release/licenses.md), including Stockfish.js, its network and the chess pieces, before considering redistribution.
