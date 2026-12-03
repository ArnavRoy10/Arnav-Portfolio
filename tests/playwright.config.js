import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./config.mjs";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.js",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: "results/playwright.json" }],
  ],
  use: {
    baseURL: BASE_URL,
    // Deterministic runs: the app's service worker is exercised separately.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      // Same Chromium engine as desktop; iPhone 13 supplies the UA, DPR and touch flags.
      use: { ...devices["iPhone 13"], browserName: "chromium", viewport: { width: 375, height: 812 } },
    },
  ],
});
