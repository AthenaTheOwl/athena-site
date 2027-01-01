import { defineConfig, devices } from "@playwright/test";

// Serves the built site, so run the build first. Set PLAY_PORT when another copy is running.
const port = Number(process.env.PLAY_PORT ?? 4331);

export default defineConfig({
  testDir: "tests-web",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "line",
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
  ],
  webServer: {
    command: `npm run preview -- --port ${port}`,
    url: `http://localhost:${port}/play/`,
    reuseExistingServer: false,
  },
});
