# ChessMind

**An adaptive chess opponent that grows with you.**

ChessMind aims to challenge players at their current level, explain mistakes using verified analysis and track improvement across games. Victories should come from good play. The opponent must never throw a game.

**Phase 0 is the development foundation.** The responsive status page checks the local FastAPI service and supports light and dark themes. There is no playable board yet. [Phase 1](ROADMAP.md#phase-1--chess-gameplay) introduces local two-player chess.

## Run locally

Use Node 22.22.1, pnpm 10.34.10, Python 3.14.4 and uv 0.14.0. See [setup](docs/development/setup.md) for installation and configuration.

```sh
pnpm install --frozen-lockfile
uv sync --project apps/api --locked
pnpm api
```

In a second terminal at the repository root, run `pnpm dev`. Open [ChessMind](http://127.0.0.1:3000) and check that both services show **Online**. The [API explorer](http://127.0.0.1:8000/docs) describes the health endpoint. No keys, databases or model downloads are required.

## Explore the project

- [Architecture and reference review](docs/architecture/overview.md) · [Data flow](docs/architecture/data-flow.md) · [API contract](docs/api/overview.md)
- [Vision and engineering rules](AGENTS.md) · [Phase checklists](ROADMAP.md) · [Change history](CHANGELOG.md)
- [Testing](docs/development/testing.md) · [Contributing](CONTRIBUTING.md) · [Research](ml/README.md) · [Benchmarks](benchmarks/README.md)

A project license has yet to be selected. Review dependencies and distribution obligations before release.
