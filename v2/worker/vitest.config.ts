import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "worker",
    setupFiles: ["../db/test/setup.ts"],
  },
});
