// Shared harness for adapter tests: a local fixture server, one browser, a fresh context per test that aborts every
// off-origin request, and counters for POSTs, submit-button clicks and form submit events. Never contacts a live page.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

export const formFixture = (f: string) => readFileSync(`${import.meta.dirname}/fixtures/forms/${f}.html`, "utf8");
export const goLive = () => Object.assign(process.env, { NODE_ENV: "production", APPLY_MODE: "live" });

/** `routes` keys are "/path" (any method) or "POST /path" (wins for POSTs). */
export function useFormServer(name: string, routes: Record<string, string>) {
  const h = { origin: "", page: undefined as unknown as Page, offsite: [] as string[], posts: [] as string[] };
  const cvPath = join(tmpdir(), `cvbot-${name}-test-${process.pid}.pdf`);
  const env = { NODE_ENV: process.env.NODE_ENV, APPLY_MODE: process.env.APPLY_MODE };
  let server: Server;
  let browser: Browser;
  let ctx: BrowserContext;

  beforeAll(async () => {
    server = createServer((req, res) => {
      const url = req.url ?? "";
      if (req.method === "POST") h.posts.push(url);
      req.resume(); // drain multipart bodies
      req.on("end", () => {
        const body = (req.method === "POST" && routes[`POST ${url}`]) || routes[url];
        res.writeHead(body ? 200 : 404, { "content-type": "text/html" }).end(body ?? "<html><body>Not found</body></html>");
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    h.origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    browser = await chromium.launch({ headless: true });
    writeFileSync(cvPath, "%PDF-1.4 test cv");
  });
  afterAll(async () => {
    await browser?.close();
    await new Promise((r) => server?.close(r));
  });
  beforeEach(async () => {
    h.offsite = [];
    h.posts = [];
    ctx = await browser.newContext();
    await ctx.route("**/*", (r) =>
      r.request().url().startsWith(h.origin) ? r.continue() : (h.offsite.push(r.request().url()), r.abort()),
    );
    h.page = await ctx.newPage();
  });
  afterEach(async () => {
    await ctx.close();
    for (const [k, v] of Object.entries(env)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  });
  return Object.assign(h, { cvPath });
}

/** Counts clicks on `button` and submit events on any form, inside the page. */
export async function watchSubmit(page: Page, button: string) {
  await page.evaluate((sel) => {
    const w = window as unknown as { clicks: number; submits: number };
    w.clicks = w.submits = 0;
    document.querySelector(sel)!.addEventListener("click", () => w.clicks++);
    document.addEventListener("submit", () => w.submits++, true);
  }, button);
  return () =>
    page.evaluate(() => {
      const w = window as unknown as { clicks: number; submits: number };
      return { clicks: w.clicks, submits: w.submits };
    });
}
