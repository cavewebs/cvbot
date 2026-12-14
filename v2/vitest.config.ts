import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { projects: ["db", "worker", "web"].map((p) => `${p}/vitest.config.ts`).filter((f) => existsSync(f)) } });
