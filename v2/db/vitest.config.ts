import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "db",
    setupFiles: ["./test/setup.ts"],
    fileParallelism: false, // tests share one Postgres database
  },
});
