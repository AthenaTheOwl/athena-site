import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["src/play/**/*.test.ts", "scripts/play/**/*.test.mjs"] },
});
