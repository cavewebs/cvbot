import { existsSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

const here = import.meta.dirname;

export default defineConfig({
  test: {
    fileParallelism: false, // projects share one Postgres database; root-level only (per-project is ignored)
    projects: ["db", "worker", "web"]
      .map((p) => join(here, p, "vitest.config.ts"))
      .filter((f) => existsSync(f)),
  },
});
