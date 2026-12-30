import path from "node:path";
import { defineConfig } from "vitest/config";

const databaseUrl = process.env.TEST_DATABASE_URL ?? "postgresql://autoreport:autoreport@localhost:5432/autoreport_test";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve("src"), "server-only": path.resolve("tests/stubs/server-only.ts") },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    globalSetup: "tests/global-setup.ts",
    fileParallelism: false,
    env: { DATABASE_URL: databaseUrl, TEST_DATABASE_URL: databaseUrl, STORAGE_DIR: path.resolve(".data/test-uploads") },
  },
});
