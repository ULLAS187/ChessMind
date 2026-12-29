import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const api = "http://127.0.0.1:8100";
export default defineConfig({
  testMatch: "tests/**/*.spec.ts",
  use: { baseURL },
  webServer: [
    {
      command:
        "uv run --directory ../api uvicorn app.main:app --host 127.0.0.1 --port 8100",
      url: api + "/health",
      env: { CHESSMIND_COACH: "local" },
    },
    {
      command: "pnpm start -p 3100",
      url: baseURL,
      env: { CHESSMIND_API_URL: api },
    },
  ],
});
