import { defineConfig, devices } from "@playwright/test";

// npx playwright test -c src/play/audio/browser
// The harness tests use the source. The site tests use the built site, so run the build first.
const root = "../../../..";
const port = Number(process.env.PLAY_PORT ?? 4387);

export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  workers: 2,
  reporter: "line",
  timeout: 60_000,
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...(process.platform === "win32" ? { channel: "chromium" } : {}) } },
    { name: "firefox", use: devices["Desktop Firefox"] },
  ],
  webServer: [
    { command: `npx vite --port ${port + 1} --strictPort`, cwd: root, url: `http://localhost:${port + 1}/src/play/audio/browser/harness.html`, reuseExistingServer: false },
    { command: `npm run preview -- --port ${port}`, cwd: root, url: `http://localhost:${port}/play/`, reuseExistingServer: false },
  ],
});
export const harness = `http://localhost:${port + 1}/src/play/audio/browser/harness.html`;
