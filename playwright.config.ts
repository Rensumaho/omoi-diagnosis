import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3130", browserName: "chromium" },
  webServer: {
    command: process.env.OMOI_E2E_PREVIEW === "1"
      ? "npm run db:local && wrangler dev --local --ip 127.0.0.1 --port 3130"
      : "npm run db:local && npm run dev -- --port 3130",
    url: "http://127.0.0.1:3130/ja",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
