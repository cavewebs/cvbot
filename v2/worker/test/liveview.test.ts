// Live view against the -captcha fixture, served at a real Greenhouse URL by a route in the test's own browser context:
// nothing leaves the machine (every other request is aborted), and the worker's ATS-host checks run unchanged.
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { WebSocket } from "ws";
import { applications, companies, db, jobs, preferences, profiles, users, type Application } from "@cvbot/db";
import type { AppContent, Profile } from "@cvbot/db/src/types.ts";
import { greenhouse } from "../src/adapters/greenhouse.ts";
import { isPrivateAddress, startLiveView, type LiveView } from "../src/liveview.ts";
import { storeFile } from "../src/render.ts";
import { formFixture, goLive } from "./forms.ts";

const PUBLIC = "https://app.example.test";
const JOB_URL = "https://boards.greenhouse.io/acme/jobs/1";
const profile: Profile = {
  contact: { name: "Ada Lovelace", email: "ada@example.com", phone: "+44 20 7946 0000" },
  summary: "Engineer.",
  experience: [],
  education: [],
  skills: [],
  links: [],
  certifications: [],
};
const content: AppContent = {
  cvText: "cv",
  coverLetter: "Dear Stripe,\nI would like to apply.",
  answers: {
    question_70262900: "Ireland",
    question_70262903: "No",
    question_70262902: "Yes",
    question_70262906: "Analytical Engines Ltd",
    question_70262910: "Payments infrastructure is fun.",
    data_compliance_gdpr: "I agree to the privacy notice",
  },
};

let browser: Browser;
let lv: LiveView;
let sink: Server;
let sinkHits = 0;
let sinkOrigin = "";
let posts: string[] = [];
let reached: string[] = []; // requests that got past the live view's guard to the test's own routes
let contexts: BrowserContext[] = [];
const env = { NODE_ENV: process.env.NODE_ENV, APPLY_MODE: process.env.APPLY_MODE, PUBLIC_URL: process.env.PUBLIC_URL };

/** The test's browser context: the fixture at JOB_URL, the loopback sink passed through (only the worker's guard can
 * stop it), everything else aborted. The live view adds its own guard on top. */
async function newContext() {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  await ctx.route("**/*", (r) => {
    const u = r.request().url();
    reached.push(u);
    if (u.startsWith(sinkOrigin)) return r.continue();
    if (u === JOB_URL) return r.fulfill({ contentType: "text/html", body: formFixture("greenhouse-captcha") });
    if (u === "https://boards.greenhouse.io/confirm" && r.request().method() === "POST") {
      posts.push(u);
      return r.fulfill({ contentType: "text/html", body: formFixture("greenhouse-confirm") });
    }
    return r.abort();
  });
  contexts.push(ctx);
  return ctx;
}
const livePage = async (): Promise<Page> => contexts.at(-1)!.pages()[0];

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  sink = createServer((_, res) => { sinkHits++; res.end("ok"); });
  await new Promise<void>((r) => sink.listen(0, "127.0.0.1", r));
  sinkOrigin = `http://127.0.0.1:${(sink.address() as AddressInfo).port}/`;
  const lookup = async (host: string) => (host === "intranet.example.test" ? ["10.0.0.5"] : ["198.51.100.7"]);
  lv = await startLiveView({ port: 0, deps: { newContext, lookup } });
  await storeFile("cv/liveview-test.pdf", Buffer.from("%PDF-1.4 test cv"), "application/pdf");
});
afterAll(async () => {
  await lv?.close();
  await browser?.close();
  await new Promise((r) => sink?.close(r));
});
afterEach(() => {
  for (const [k, v] of Object.entries(env)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  posts = [];
  reached = [];
  sinkHits = 0;
  contexts = [];
});

let spec: Application["formSpec"];
async function fixtureSpec() {
  if (spec) return spec;
  const ctx = await newContext();
  const page = await ctx.newPage();
  await page.goto(JOB_URL);
  spec = await greenhouse.readForm(page);
  await ctx.close();
  return spec;
}

let seq = 0;
async function mkApp(patch: Partial<Application> = {}) {
  const n = ++seq;
  const [u] = await db().insert(users).values({ email: `lv${n}@x.io` }).returning();
  await db().insert(preferences).values({ userId: u.id, mode: "auto" });
  await db().insert(profiles).values({ userId: u.id, data: profile, standingAnswers: { other: {} } });
  const [co] = await db().insert(companies).values({ name: "Stripe", atsKind: "greenhouse", boardSlug: `s${n}` }).returning();
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: "Backend Engineer", url: JOB_URL }).returning();
  const token = randomBytes(32).toString("base64url");
  const [app] = await db()
    .insert(applications)
    .values({
      userId: u.id,
      jobId: j.id,
      status: "needs_tap",
      tapToken: token,
      tapExpiresAt: new Date(Date.now() + 86_400_000),
      formSpec: await fixtureSpec(),
      content,
      cvPdfKey: "cv/liveview-test.pdf",
      preparedAt: new Date(Date.now() + 60_000), // after the profile's updated_at
      ...patch,
    })
    .returning();
  return { app, token };
}
const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];

type Client = { ws: WebSocket; frames: number; texts: string[]; closed: Promise<number>; ready: Promise<void> };
function connect(token: string, origin = PUBLIC): Client {
  process.env.PUBLIC_URL ??= PUBLIC;
  const ws = new WebSocket(`ws://127.0.0.1:${lv.port}/tap/${token}/ws`, { origin });
  const c: Client = { ws, frames: 0, texts: [], closed: new Promise((r) => ws.on("close", (code) => r(code))), ready: undefined as never };
  c.ready = new Promise((resolve, reject) => {
    ws.on("message", (data, binary) => {
      if (binary) c.frames++;
      else {
        c.texts.push(String(data));
        if (JSON.parse(String(data)).type === "ready") resolve();
      }
    });
    ws.on("close", () => reject(new Error("closed before ready")));
  });
  c.ready.catch(() => {});
  return c;
}
const send = (c: Client, m: unknown) => c.ws.send(JSON.stringify(m));
async function waitFor<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (ok(v) || Date.now() > end) return v;
    await new Promise((r) => setTimeout(r, 100));
  }
}

describe("live view", () => {
  it("bad or expired token is refused with 4404", async () => {
    process.env.PUBLIC_URL = PUBLIC;
    expect(await connect(randomBytes(32).toString("base64url")).closed).toBe(4404);
    expect(await connect("not-a-token").closed).toBe(4404);
    const { app, token } = await mkApp({ tapExpiresAt: new Date(Date.now() - 1000) });
    expect(await connect(token).closed).toBe(4404);
    const other = await mkApp({ status: "submitted" });
    expect(await connect(other.token).closed).toBe(4404);
    expect((await get(app.id)).status).toBe("needs_tap"); // a refused connection changes nothing
  });

  it("a wrong Origin is refused with 4403", async () => {
    process.env.PUBLIC_URL = PUBLIC;
    const { app, token } = await mkApp();
    expect(await connect(token, "https://evil.example").closed).toBe(4403);
    expect((await get(app.id)).status).toBe("needs_tap");
  });

  it("client click is forwarded and completes the application", async () => {
    goLive();
    const { app, token } = await mkApp();
    const c = connect(token);
    await c.ready;
    expect((await get(app.id)).status).toBe("running");
    expect(c.frames).toBeGreaterThan(0);
    const page = await livePage();
    expect(await page.locator("#first_name").inputValue()).toBe("Ada"); // filled before the user is asked
    const box = (await page.locator("#human-check-done").boundingBox())!;
    send(c, { type: "click", x: box.x + box.width / 2, y: box.y + box.height / 2 });
    expect(await c.closed).toBe(1000);
    expect(c.texts.map((t) => JSON.parse(t).type)).toContain("done");
    const r = await get(app.id);
    expect(r).toMatchObject({ status: "submitted", tapToken: null, tapExpiresAt: null, screenshotKey: `screens/${app.id}.png` });
    expect(r.submittedAt).toBeInstanceOf(Date);
    expect(await connect(token).closed).toBe(4404); // single use
  }, 60_000);

  it("a second connection gets 4409", async () => {
    goLive();
    const { app, token } = await mkApp();
    const first = connect(token);
    await first.ready;
    expect(await connect(token).closed).toBe(4409);
    first.ws.close();
    await first.closed;
    await waitFor(() => get(app.id), (r) => r.status !== "running");
  }, 60_000);

  it("closing the socket with the form still present goes back to needs_tap", async () => {
    goLive();
    const { app, token } = await mkApp();
    const c = connect(token);
    await c.ready;
    c.ws.close();
    const r = await waitFor(() => get(app.id), (r) => r.status !== "running");
    expect(r).toMatchObject({ status: "needs_tap", tapToken: token });
    expect(posts).toEqual([]);
  }, 60_000);

  it("dry run fills and streams but never clicks submit, and ends skipped dry-run", async () => {
    process.env.PUBLIC_URL = PUBLIC; // not live
    const { app, token } = await mkApp();
    const c = connect(token);
    await c.ready;
    expect(c.frames).toBeGreaterThan(0);
    const page = await livePage();
    expect(await page.locator("#first_name").inputValue()).toBe("Ada");
    // Even a user's click on the submit button is not relayed in dry run.
    await page.locator("button[type=submit]").scrollIntoViewIfNeeded();
    const box = (await page.locator("button[type=submit]").boundingBox())!;
    send(c, { type: "click", x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await new Promise((r) => setTimeout(r, 1500));
    c.ws.close();
    const r = await waitFor(() => get(app.id), (r) => r.status !== "running");
    expect(r).toMatchObject({ status: "skipped", reason: "dry-run", tapToken: null });
    expect(posts).toEqual([]);
  }, 60_000);

  it("requests to loopback and private addresses are aborted", async () => {
    goLive();
    const { token } = await mkApp();
    const c = connect(token);
    await c.ready;
    const page = await livePage();
    const port = new URL(sinkOrigin).port;
    // https, so mixed-content blocking can't be what stops them; a public control shows requests do get through.
    const targets = [`https://127.0.0.1:${port}/`, `https://localhost:${port}/`, "https://169.254.169.254/latest/meta-data/",
      "https://[::1]/", "https://intranet.example.test/", "https://cdn.example.test/ok.js"];
    await page.evaluate(async (us) => { await Promise.all(us.map((u) => fetch(u, { mode: "no-cors" }).catch(() => {}))); }, targets);
    expect(reached).toContain("https://cdn.example.test/ok.js");
    expect(reached.filter((u) => targets.slice(0, -1).includes(u))).toEqual([]);
    expect(sinkHits).toBe(0);
    c.ws.close();
    await c.closed;
  }, 60_000);

  it("navigating off the ATS ends the session without sending the request", async () => {
    goLive();
    const { app, token } = await mkApp();
    const c = connect(token);
    await c.ready;
    const page = await livePage();
    await page.evaluate(() => { location.href = "https://evil.example/"; });
    expect(await c.closed).toBe(1000);
    const r = await waitFor(() => get(app.id), (r) => r.status !== "running");
    expect(r).toMatchObject({ status: "needs_tap", tapToken: token }); // untouched form: nothing went out
    expect(reached).not.toContain("https://evil.example/");
  }, 60_000);

  it("isPrivateAddress covers loopback, private, link-local and metadata addresses", () => {
    for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1"]) {
      expect(isPrivateAddress(a), a).toBe(true);
    }
    for (const a of ["198.51.100.7", "8.8.8.8", "2606:4700::1111"]) expect(isPrivateAddress(a), a).toBe(false);
  });
});
