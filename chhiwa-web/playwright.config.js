import { defineConfig, devices } from "@playwright/test";
const live = process.env.CHHIWA_SYSTEM === "1";
const executablePath = process.env.CHHIWA_BROWSER_EXECUTABLE;
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  reporter: [["list"], ["json", { outputFile: "test-results/results.json" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: "desktop",
      testMatch: "frontend.spec.js",
      use: { viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "mobile",
      testMatch: "frontend.spec.js",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    ...(live
      ? [
          {
            name: "system",
            testMatch: "system.spec.js",
            use: { viewport: { width: 1440, height: 1000 } },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command:
        "CHHIWA_API_PROXY=http://127.0.0.1:3105 npm run dev -- --port 4173 --strictPort",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      timeout: 30000,
    },
    ...(live
      ? [
          {
            command:
              "cd ../chhiwa-api && npm run build && PORT=3105 OBSERVE_ENABLED=false OPENAI_API_KEY= OPENAI_CHAT_MODEL= DELIVERY_ENABLED=false node --env-file=.env dist/main.js",
            url: "http://127.0.0.1:3105/api/v1/health",
            reuseExistingServer: false,
            timeout: 60000,
          },
        ]
      : []),
  ],
});
