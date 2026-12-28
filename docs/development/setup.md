# Local setup

Run commands from the repository root. Use Node 22.22.1 (.node-version) and Python 3.14.4 (apps/api/.python-version). Install pnpm with `npm install --global pnpm@10.34.10` and uv with `pipx install uv==0.14.0` or install the same versions through your preferred manager. Ensure both binaries are on PATH. uv can provision the pinned interpreter.

```sh
pnpm install --frozen-lockfile
uv sync --project apps/api --locked
```

Use `pnpm api` and `pnpm dev` in separate terminals. Each watches its own sources. Stop each with Ctrl+C. The API listens on 127.0.0.1 port 8000 and Next.js on 127.0.0.1 port 3000. For a production-mode check, stop the web dev server, run `pnpm build`, then `pnpm --filter @chessmind/web start`.

The defaults need no files. To use another trusted local API origin, copy .env.example to apps/web/.env.local, adjust CHESSMIND_API_URL and restart Next.js. For example, run `uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8001` and set the origin to http://127.0.0.1:8001. Keep credentials outside version control. The web server reads this setting privately.

If the API is unavailable, check `curl -f http://127.0.0.1:8000/health`, the configured origin and any port conflicts. Start the correct service and click Refresh. A successful reply must match the [contract](../api/overview.md).

## Dependency choices

The lockfiles record exact resolutions. Check [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [pnpm](https://pnpm.io/installation), [uv](https://docs.astral.sh/uv/getting-started/installation/), [FastAPI](https://fastapi.tiangolo.com/tutorial/), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro) when updating. Keep CI tool pins aligned.

Next.js 16 and React 19 provide the App Router. Tailwind 4 uses PostCSS. Lucide supplies interface icons. FastAPI uses Pydantic 2 for the response schema and Uvicorn for ASGI. The knight illustration is original SVG. See package manifests and lockfiles for tooling and transitive dependencies. Defer shadcn/ui until a shared component is needed, state and chess libraries until gameplay, SQLAlchemy and Alembic until persistence, and Docker until release preparation.
