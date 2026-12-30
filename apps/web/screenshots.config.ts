import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  workers: 1,
  timeout: 90000,
  testMatch: "tests/*.capture.ts",
  use: { ...base.use, viewport: { width: 1320, height: 960 } },
});
