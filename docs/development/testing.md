# Verification

Install both locked environments per [setup](setup.md). Run these commands in order from the root.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @chessmind/web exec playwright install chromium --only-shell
pnpm e2e
```

Use `pnpm format` to apply Prettier and Ruff formatting. ESLint and Ruff lint sources. Next generates route types before strict tsc, and mypy checks API code and tests in strict mode. Vitest checks valid, malformed, failed and timed-out responses. pytest exercises the ASGI contract. Playwright starts the production web build and a separate API on loopback ports 3100 and 8100. Keep these ports free. CI adds browser OS dependencies with `--with-deps`.

For manual recovery testing, stop the local API while the web server runs. Refresh the page, confirm the web row stays online and the API row reports unavailable, restart the API and use Refresh again. Test keyboard operation, both color schemes and narrow screens. Record actual results and limitations per phase.
