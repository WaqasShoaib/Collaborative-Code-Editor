import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    testTimeout: 10000,
    hookTimeout: 10000,
    // Run test files sequentially to avoid port conflicts
    pool: "forks",
    forks: {
      singleFork: true,
    },
    reporters: ["verbose"],
  },
});
