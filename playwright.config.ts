import { defineConfig, devices } from "@playwright/test";
import {
  E2E_API_ORIGIN,
  E2E_API_PORT,
  E2E_DATABASE_URL,
  E2E_FRONTEND_ORIGIN,
  E2E_FRONTEND_PORT,
} from "./tests/e2e/runtime";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: E2E_FRONTEND_ORIGIN,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "python tests/e2e/run_backend.py",
      url: `${E2E_API_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        DATABASE_URL: E2E_DATABASE_URL,
        MEDX_E2E_API_PORT: `${E2E_API_PORT}`,
      },
    },
    {
      command: `npm run dev -- --hostname 127.0.0.1 --port ${E2E_FRONTEND_PORT}`,
      url: `${E2E_FRONTEND_ORIGIN}/doctor`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        ...process.env,
        NEXT_PUBLIC_MEDX_API_URL: E2E_API_ORIGIN,
      },
    },
  ],
});
