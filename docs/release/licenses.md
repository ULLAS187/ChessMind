# Dependencies and attribution

## Project decision

The owner has not selected a license for ChessMind. This inventory records package metadata, bundled notices and open questions. It does not grant redistribution rights. Review ownership of contributions, the exact artifacts to distribute, third-party terms and compatibility together before choosing a license. Treat public distribution as pending.

## Engine and artwork

- [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) by Nathan Rugg and contributors. The Lite single-threaded loader credits Chess.com, LLC (2026), [Stockfish](https://github.com/official-stockfish/Stockfish) authors T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors, and [network nn-61e7af4bb97d](https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d) by Chris Bao (sscg13). The loader states GPLv3.
- The [asset script](../../apps/web/scripts/engine-assets.mjs) copies the loader, WASM and GPL text unchanged. Inspect `/stockfish/Copying.txt` on the running site. Keep the headers and license. Before distributing browser assets or images, identify and verify the corresponding source, build scripts, network provenance and any patches for the exact binaries. Decide how recipients obtain that source. Review the scope of GPL terms across the worker boundary and packaged application. The copied text alone leaves this review open.
- [react-chessboard](https://github.com/Clariity/react-chessboard) credits Ryan Gregory (2022), MIT. Its renderers supply the piece artwork seen in the app and screenshots. Confirm the artwork's provenance, license and credit requirements separately before distribution. ChessMind supplies its own knight illustration.
- [Lucide](https://lucide.dev/) credits Lucide Contributors (2026, ISC) and Cole Bemis for Feather portions (2013–2026, MIT). Retain both notices.
- The [model card](../../ml/MODEL_CARD.md) identifies the January 2013 [Lichess](https://database.lichess.org/) CC0 game records and training procedure for `linear-v1-d8f20d616113`. The API includes numeric coefficients. Raw games and research environments stay outside the Docker build. Review any replacement data, model and optional provider terms separately.

## Direct dependency inventory

Checked against installed manifests and Python distribution metadata from [pnpm](../../pnpm-lock.yaml), [API](../../apps/api/uv.lock) and [research](../../ml/uv.lock) locks. Versions reflect this review.

| Scope               | Packages                                                                                                                                   | Declared terms                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Web                 | Next.js 16.5.3, React, react-dom and react-is 19.3.1, react-chessboard 5.12.4, Recharts 3.11.3, Zustand 5.1.1                              | MIT                                                        |
| Icons               | lucide-react 0.577.0                                                                                                                       | ISC and Feather MIT notices                                |
| Rules               | chess.js 1.4.0                                                                                                                             | BSD-2-Clause                                               |
| Browser engine      | stockfish 19.0.2                                                                                                                           | GPL-3.0                                                    |
| API                 | FastAPI 0.169.1, Pydantic 2.14.4, SQLAlchemy 2.0.59, Alembic 1.20.1                                                                        | MIT                                                        |
| API                 | Uvicorn 0.58.0, HTTPX 0.29.0                                                                                                               | BSD-3-Clause                                               |
| Research            | chess 2.1.0                                                                                                                                | GPL-3.0-or-later                                           |
| Research            | scikit-learn 1.8.0                                                                                                                         | BSD-3-Clause                                               |
| Research            | NumPy 2.4.2                                                                                                                                | BSD-3-Clause, 0BSD, MIT, Zlib, CC0-1.0 and bundled notices |
| Build and types     | Tailwind CSS and @tailwindcss/postcss 4.3.5, PostCSS 8.5.35, @types/node 22.20.8, @types/react 19.3.4, @types/react-dom 19.3.0             | MIT                                                        |
| Tooling             | Prettier 3.10.3, ESLint 9.39.5, eslint-config-next 16.5.3, typescript-eslint 8.77.0, Vitest 4.1.12, Ruff 0.17.8, mypy 1.20.2, pytest 9.2.0 | MIT                                                        |
| Tooling             | TypeScript 5.9.3, @playwright/test 1.66.1                                                                                                  | Apache-2.0                                                 |
| Accessibility tests | axe-core 4.14.1                                                                                                                            | MPL-2.0                                                    |

## Transitive components

The Linux x64 pnpm inventory also identifies `@img/sharp-libvips-linux-x64` 1.3.5 (LGPL-3.0-or-later), `lightningcss` and its GNU/Linux binary 1.33.0 (MPL-2.0), `caniuse-lite` 1.0.30001835 (CC-BY-4.0) and `victory-vendor` 38.2.1 (MIT, ISC and BSD-3-Clause). Check the bundled native library sources and notices, attribution for browser data, and any modified files. Platform-specific dependencies vary. The browser, build environment and server images can contain different subsets.

## Repeat the review

From the root after [installation](../development/setup.md), enumerate transitive components too.

```sh
pnpm licenses list --json
uv pip list --python apps/api/.venv/bin/python
uv pip list --python ml/.venv/bin/python
```

Inspect each package's LICENSE, COPYING, NOTICE, wheel metadata and bundled native libraries. Compare installed contents with the proposed browser output, server tree and image layers. Include base OS packages, Node, Python, package managers and any retained development dependencies. Record exact versions, changes and missing notices. Gather applicable texts and resolve unknowns before any owner decision. Recheck whenever locks, build inputs or distribution formats change.
