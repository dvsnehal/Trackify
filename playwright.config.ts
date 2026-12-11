import { defineConfig, devices } from "@playwright/test";

process.loadEnvFile(".env.local");

// Mobile-first: every journey runs at a 360 px Android viewport (§11).
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["line"]],
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } }],
  // Its own server with the AI key blanked: e2e always uses the offline mock reader, so it is
  // deterministic and never spends the free Gemini quota (CLAUDE.md: real calls only for the eval).
  webServer: {
    command: "npx next dev --hostname 127.0.0.1 --port 3100", url: "http://127.0.0.1:3100/sign-in",
    reuseExistingServer: false, timeout: 180_000, env: { AI_API_KEY: "", NEXT_DIST_DIR: ".next-e2e" },
  },
});
