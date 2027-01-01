import { defineConfig, devices } from "@playwright/test";

// Serves the built site, so run the build first. Set PLAY_PORT when another copy is running.
const port = Number(process.env.PLAY_PORT ?? 4331);

export default defineConfig({
  testDir: "tests-web",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 4 : 2,
  // A retried pass is listed as flaky in the log.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "line",
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      testIgnore: "phone.spec.ts",
      // On Windows the standalone headless shell intermittently hangs on local navigation.
      use: { ...devices["Desktop Chrome"], ...(process.platform === "win32" ? { channel: "chromium" } : {}) },
    },
    { name: "firefox", testIgnore: "phone.spec.ts", use: devices["Desktop Firefox"] },
    { name: "webkit", testIgnore: "phone.spec.ts", use: devices["Desktop Safari"] },
    {
      name: "touch",
      testMatch: "phone.spec.ts",
      use: { ...devices["iPhone 13 Mini"], browserName: "webkit", hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } },
    },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/play/`,
    reuseExistingServer: false,
  },
});
