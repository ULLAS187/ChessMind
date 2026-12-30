# Local production verification

Use a trusted single-user machine. Both processes bind to IPv4 loopback. Leave ports 3000 and 8000 free. Run commands from the checkout root in a fresh shell without private environment files. See [setup](../development/setup.md) for tool versions.

## Native processes

Run a production build. The web build copies Stockfish and its license into the public directory. The API runs directly from its locked Python environment. It needs the numeric model in `apps/api/app/opening.json`, migrations and a writable database directory. No training dependencies or datasets are needed.

```sh
export NEXT_TELEMETRY_DISABLED=1
pnpm install --frozen-lockfile
pnpm build
uv sync --project apps/api --locked --no-dev
```

In the API terminal, isolate verification data from any existing profile. Keep the printed temporary directory for this session. Reuse the same absolute database path to test persistence after restart.

```sh
export CHESSMIND_COACH=local
export CHESSMIND_DB="$(mktemp -d)/chessmind.sqlite3"
echo "$CHESSMIND_DB"
uv run --directory apps/api --locked --no-dev alembic upgrade head
uv run --directory apps/api --locked --no-dev alembic check
uv run --directory apps/api --locked --no-dev uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In the web terminal, start the production server.

```sh
export NEXT_TELEMETRY_DISABLED=1
export CHESSMIND_API_URL=http://127.0.0.1:8000
pnpm --filter @chessmind/web start
```

## Smoke test

1. Open [/status](http://127.0.0.1:3000/status). Both services should respond. Run the [API read checks](../api/overview.md#calling-the-services). The initial profile should be empty.
2. Open [the board](http://127.0.0.1:3000). Confirm the [engine license](http://127.0.0.1:3000/stockfish/Copying.txt) loads. Follow the [two-move lesson](../../README.md#try-a-two-move-lesson). Verify a Black reply, Local feedback, an alternate move and a saved game.
3. Stop the API with Ctrl+C. Refresh status and check the unavailable state. Start a new game and verify that play continues. Restart the API in the same shell and refresh the dashboard. Check the saved game and export JSON.
4. Stop both processes with Ctrl+C. Keep any profile exports private. Use `uv sync --project apps/api --locked` to restore development tools.

## Docker option for Linux

The [Dockerfile](../../Dockerfile) has separate web and API targets. [Compose](../../compose.yaml) starts the API first and waits for liveness. The API upgrades its own named SQLite volume on startup. Both targets run as non-root users. The web target retains the built pnpm workspace, including development packages. Image size and notices must account for them.

Use Linux Docker Engine with BuildKit, Compose and a **local** daemon. Host networking lets both services use the same 127.0.0.1 origin required by profile validation. There are no published ports. Host networking also gives containers access to host network services. Use only on a trusted machine. Prefer native processes when host networking is unavailable or inappropriate.

Validate configuration offline with `docker compose config --quiet`. Check the Docker context before running builds. Builds can fetch base images and packages. Only use the following local test when access to those sources is allowed. Use an unused project name for a fresh volume.

```sh
docker compose -p chessmind-check build
docker compose -p chessmind-check up --no-build --wait
docker compose -p chessmind-check ps
```

Repeat the smoke test. Use `docker compose -p chessmind-check stop api` and `docker compose -p chessmind-check start api` for the restart check. Inspect local logs if a health check fails. Check port conflicts, migration errors and volume ownership. Run `docker compose -p chessmind-check down` to stop the stack. The named volume persists. Do not remove a volume containing games you need.

## Deployment options and limits

- **Local web only** supports game play, engine analysis and deterministic feedback. Profiles and rating inference require the API.
- **Two local processes** provide all default features with separate web and Python dependency management.
- **Linux containers** isolate runtimes and preserve SQLite in a named volume. Use a single API writer. Before upgrades, stop writes, back up the database and test restoring a copy. A JSON export is for inspection. A schema downgrade can drop data.
- **Hosted operation** needs separate design and owner approval. Static file hosting cannot serve Next.js API routes. A shared service needs identity, per-user access controls, isolated storage, secure transport, resource limits, deletion policy and provider consent. Existing loopback checks assume a single local user. No public configuration or automated deployment is provided.
