import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const api = "http://127.0.0.1:8100";
export default defineConfig({
  testMatch: "tests/**/*.spec.ts",
  use: { baseURL },
  webServer: [
    {
      command:
        "uv run --directory ../api alembic upgrade head && uv run --directory ../api uvicorn app.main:app --host 127.0.0.1 --port 8100",
      url: api + "/health",
      env: {
        CHESSMIND_COACH: "local",
        CHESSMIND_DB: join(tmpdir(), `chessmind-${randomUUID()}.sqlite3`),
      },
    },
    {
      command: "pnpm start -p 3100",
      url: baseURL,
      env: { CHESSMIND_API_URL: api },
    },
  ],
});
