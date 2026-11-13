import { defineConfig, devices } from "@playwright/test";

process.loadEnvFile(".env.local");

// Mobile-first: every journey runs at a 360 px Android viewport (§11).
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["line"]],
  use: { baseURL: "http://127.0.0.1:3000", trace: "retain-on-failure" },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } }],
  webServer: { command: "npm run dev", url: "http://127.0.0.1:3000/sign-in", reuseExistingServer: true, timeout: 120_000 },
});
