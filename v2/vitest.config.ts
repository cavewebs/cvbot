import { existsSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

const here = import.meta.dirname;

export default defineConfig({
  test: {
    projects: ["db", "worker", "web"]
      .map((p) => join(here, p, "vitest.config.ts"))
      .filter((f) => existsSync(f)),
  },
});
