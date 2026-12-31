import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 4330);
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0, // a test that needs a second try is a bug in the test or the shop
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : undefined,
  timeout: 15_000,
  expect: { timeout: 3_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, timezoneId: "Asia/Manila", locale: "en-PH", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    ...(process.env.ALL_BROWSERS ? [{ name: "firefox", use: devices["Desktop Firefox"] }, { name: "webkit", use: devices["Desktop Safari"] }] : []),
  ],
  webServer: { command: "node app/server.ts", url: `http://localhost:${port}/api/products`, env: { PORT: String(port), BUG: process.env.BUG ?? "" }, reuseExistingServer: false },
});
