FROM node:22.22.1-bookworm-slim AS web-build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /workspace
RUN npm install --global pnpm@10.34.10
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ packages/
COPY apps/web/ apps/web/
RUN pnpm install --frozen-lockfile && pnpm build

FROM node:22.22.1-bookworm-slim AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 CHESSMIND_API_URL=http://127.0.0.1:8000
WORKDIR /workspace/apps/web
COPY --from=web-build --chown=node:node /workspace/ /workspace/
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3000"]

FROM python:3.14.4-slim-bookworm AS api
ENV CHESSMIND_COACH=local CHESSMIND_DB=/data/chessmind.sqlite3 \
    PYTHONDONTWRITEBYTECODE=1 PATH="/srv/api/.venv/bin:$PATH"
WORKDIR /srv/api
RUN pip install --no-cache-dir uv==0.14.0 \
    && useradd --create-home chessmind \
    && mkdir /data && chown chessmind:chessmind /data
COPY apps/api/pyproject.toml apps/api/uv.lock ./
RUN uv sync --locked --no-dev --no-python-downloads
COPY apps/api/app/ app/
COPY apps/api/alembic.ini ./
COPY apps/api/migrations/ migrations/
USER chessmind
CMD ["sh", "-c", "alembic upgrade head && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"]
