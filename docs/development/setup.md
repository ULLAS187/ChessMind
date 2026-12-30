# Local setup

Run commands from the repository root. Use Node 22.22.1 (.node-version) and Python 3.14.4 (apps/api/.python-version). Install pnpm with `npm install --global pnpm@10.34.10` and uv with `pipx install uv==0.14.0` or install the same versions through your preferred manager. Ensure both binaries are on PATH. uv can provision the pinned interpreter.

```sh
pnpm install --frozen-lockfile
uv sync --project apps/api --locked
uv sync --project ml --locked
```

Run `pnpm dev` for local play at /. Run `pnpm api` separately to check both services at /status. Each watches its own sources. Stop each with Ctrl+C. The API listens on 127.0.0.1 port 8000 and Next.js on 127.0.0.1 port 3000. For a production-mode check, stop the web dev server, run `pnpm build`, then `pnpm --filter @chessmind/web start`.

The defaults need no files. To use another trusted local API origin, copy .env.example to apps/web/.env.local, adjust CHESSMIND_API_URL and restart Next.js. For example, run `uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8001` and set the origin to http://127.0.0.1:8001. Keep credentials outside version control. The web server reads this setting privately.

If the API is unavailable, check `curl -f http://127.0.0.1:8000/health`, the configured origin and any port conflicts. Start the correct service and click Refresh. A successful reply must match the [contract](../api/overview.md).

## Dependency choices

The lockfiles record exact resolutions. Check [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [pnpm](https://pnpm.io/installation), [uv](https://docs.astral.sh/uv/getting-started/installation/), [FastAPI](https://fastapi.tiangolo.com/tutorial/), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro) when updating. Keep CI tool pins aligned.

Next.js 16 and React 19 provide the App Router. Tailwind 4 uses PostCSS. Lucide supplies interface icons. FastAPI uses Pydantic 2 for the response schema and Uvicorn for ASGI. The knight illustration is original SVG. See package manifests and lockfiles for tooling and transitive dependencies. Defer shadcn/ui until a shared component is needed and Docker until release preparation.

Phase 1 uses [chess.js 1.4.0](https://github.com/jhlywa/chess.js) (BSD-2-Clause) for rules, [react-chessboard 5.12.4](https://github.com/Clariity/react-chessboard) (MIT) for piece rendering and [Zustand 5.1.1](https://github.com/pmndrs/zustand) (MIT) for per-game state. The web runtime uses React 19 and Node 22. Keep upstream notices with distributed code and review piece artwork attribution before release.

## Browser engine

The web package pins [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) by Nathan Rugg and contributors, based on [Stockfish](https://github.com/official-stockfish/Stockfish). Its npm archive contains multiple builds. The web predev and prebuild scripts copy only the Lite single-threaded loader, matching WASM and GPL-3.0 license into the ignored public/stockfish directory. Use the package scripts so assets exist before Next.js starts. No CDN, separate engine process or cross-origin isolation is needed.

The engine runs as a classic Web Worker using [UCI commands](https://official-stockfish.github.io/docs/stockfish-wiki/UCI-&-Commands.html). Use a browser with Workers and WebAssembly enabled. If startup fails, check the JS and WASM requests under /stockfish/, rebuild assets with `pnpm --filter @chessmind/web prebuild`, then retry. The [license](http://127.0.0.1:3000/stockfish/Copying.txt) is available locally. Before redistribution, review GPL obligations and corresponding source provision for the exact build. No release or distribution has been prepared.

## Research environment

Play only requires the web dependencies. Full verification also uses the separate locked Python 3.14.4 environment under `ml/`. The [training guide](../../ml/README.md) covers PGN sources, permissions and optional downloads. Tests require no dataset download.

The pinned [chess 2.1.0](https://pypi.org/project/chess/2.1.0/) distribution provides python-chess under GPL-3.0-or-later. [NumPy 2.4.2](https://pypi.org/project/numpy/2.4.2/) uses BSD terms with additional bundled licenses. [scikit-learn 1.8.0](https://pypi.org/project/scikit-learn/1.8.0/) uses BSD-3-Clause. Python's [compression.zstd](https://docs.python.org/3.14/library/compression.zstd.html) reads compressed inputs. Keep these research dependencies out of the API environment. Review all licensing obligations before redistribution.

## Optional AI coach

Local feedback needs no credentials. The API uses the existing locked [HTTPX](https://www.python-httpx.org/) 0.28.1 dependency (BSD-3-Clause) at runtime for asynchronous provider requests. Choose one provider in the API process environment. Restart the API after changing settings.

- **Gemini**. Set `CHESSMIND_COACH=gemini`, `CHESSMIND_COACH_MODEL` to a supported model ID without the models/ prefix and `GEMINI_API_KEY` through your server-side secret manager. Use a model supporting [structured JSON output](https://ai.google.dev/gemini-api/docs/structured-output). Keep the key out of web environment files, shell history and Git.
- **Ollama**. Run Ollama on 127.0.0.1 port 11434 with an installed local model supporting [structured output](https://docs.ollama.com/capabilities/structured-outputs). Set `CHESSMIND_COACH=ollama` and `CHESSMIND_COACH_MODEL` to its installed tag. Use a local model for private play. Slow starts may exceed the four-second deadline.

Run `pnpm api` in that environment. The browser automatically sends structured facts for each displayed player report to the configured API, including after imports. Gemini configuration sends those facts to the cloud and may incur charges. Use the default `CHESSMIND_COACH=local` for local feedback. Never expose this unauthenticated local API publicly.

## Local profile

Run these commands from the repository root before using Profile.

```sh
uv sync --project apps/api --locked
uv run --directory apps/api alembic upgrade head
pnpm api
```

Start `pnpm dev` in another terminal. Both services must use loopback. The default database is `apps/api/chessmind.sqlite3`, ignored by Git. To isolate another player, set `CHESSMIND_DB` to an absolute file path in a private directory before both migration and API startup. Restart the API when changing files. Use a separate empty file for manual deletion tests.

[SQLAlchemy](https://pypi.org/project/SQLAlchemy/) and [Alembic](https://pypi.org/project/alembic/) support Python 3.14 and use the MIT license. The API lockfile pins 2.0.59 and 1.20.1 respectively. Check schema drift with `uv run --directory apps/api alembic check`. Back up the database before changing revisions. Downgrading to base drops all saved games.

Local storage is unencrypted. Anyone with access to the running services or file can access this single profile. Keep it private. Deletion clears database rows and derived statistics. It does not erase downloads, backups, the current board or residual disk data.

## Dashboard

Run `pnpm install --frozen-lockfile` after updating. Follow [local profile setup](#local-profile) and open http://127.0.0.1:3000/dashboard. The dashboard uses [Recharts 3.11.3](https://github.com/recharts/recharts) with [react-is 19.3.1](https://www.npmjs.com/package/react-is), both MIT licensed. The latter matches the locked React version. The dashboard uses the existing local database and needs no coaching credentials.

## Quality tooling

The web workspace pins [axe-core 4.14.1](https://github.com/dequelabs/axe-core) as a development dependency (MPL-2.0). Playwright injects it only into test pages. Use the locked Chromium test environment for CPU throttling. See [verification](testing.md#phase-10-quality-checks).
