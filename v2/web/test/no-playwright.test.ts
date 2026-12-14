import { registerHooks } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/session.ts", () => ({ requireUserId: async () => "", sessionUserId: async () => null })); // next-auth needs Next's runtime

// R25: the web app must never load Playwright. Records every module resolution that names it.
const seen: string[] = [];
registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    if (/(^|\/)playwright(-core)?(\/|$)/.test(spec) || /\/node_modules\/(\.pnpm\/)?playwright/.test(r.url)) seen.push(spec);
    return r;
  },
});

describe("web's worker entry", () => {
  it("does not pull in playwright (and the check itself does catch it)", async () => {
    await import("../lib/worker.ts");
    await import("../lib/actions.ts");
    expect(seen).toEqual([]);
    await import("@cvbot/worker/src/render.ts"); // positive control: render.ts does load playwright
    expect(seen.length).toBeGreaterThan(0);
  });
});

describe("R9", () => {
  it("no dangerouslySetInnerHTML anywhere in the web app", () => {
    const root = join(import.meta.dirname, "..");
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? (["node_modules", ".next", "test"].includes(e.name) ? [] : files(join(dir, e.name))) : [join(dir, e.name)],
      );
    const hits = files(root).filter((f) => /\.(t|j)sx?$/.test(f) && readFileSync(f, "utf8").includes("dangerouslySetInnerHTML"));
    expect(hits).toEqual([]);
  });
});
