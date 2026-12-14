// Live view against the -captcha fixture, served at a real Greenhouse URL by a route in the test's own browser context:
// nothing leaves the machine (every other request is aborted), and the worker's ATS-host checks run unchanged.
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import { connect as tcpConnect, type AddressInfo, type Socket } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { request as httpRequest } from "node:http";
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "playwright";
import { WebSocket } from "ws";
import { applications, companies, db, jobs, preferences, profiles, users, type Application } from "@cvbot/db";
import type { AppContent, Profile } from "@cvbot/db/src/types.ts";
import { greenhouse } from "../src/adapters/greenhouse.ts";
import { isPrivateAddress, startEgressProxy, startLiveView, type LiveView } from "../src/liveview.ts";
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
let sinkConnections = 0; // TCP connections of any kind, TLS attempts included
let sinkOrigin = "";
let sinkPort = "";
let posts: string[] = [];
let reached: string[] = []; // requests that got past the live view's guard to the test's own routes
let contexts: BrowserContext[] = [];
let jobPage = "greenhouse-captcha"; // the fixture served at JOB_URL
let onPost = async () => formFixture("greenhouse-confirm"); // the ATS's answer to the form POST
const env = { NODE_ENV: process.env.NODE_ENV, APPLY_MODE: process.env.APPLY_MODE, PUBLIC_URL: process.env.PUBLIC_URL };

/** The test's browser context, with the live view's options (its egress proxy): the fixture at JOB_URL, requests to the
 * loopback sink passed on to the network (only the proxy can stop them), everything else aborted. */
async function newContext(options: BrowserContextOptions = {}) {
  const ctx = await browser.newContext({ serviceWorkers: "block", ...options });
  await ctx.route("**/*", async (r) => {
    const u = r.request().url();
    reached.push(u);
    if (new URL(u).port === sinkPort) return r.continue();
    if (u === JOB_URL) return r.fulfill({ contentType: "text/html", body: formFixture(jobPage) });
    if (u === "https://boards.greenhouse.io/confirm" && r.request().method() === "POST") {
      posts.push(u);
      return r.fulfill({ contentType: "text/html", body: await onPost() });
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
  sink.on("connection", () => sinkConnections++);
  await new Promise<void>((r) => sink.listen(0, "127.0.0.1", r));
  sinkPort = String((sink.address() as AddressInfo).port);
  sinkOrigin = `http://127.0.0.1:${sinkPort}/`;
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
  sinkHits = sinkConnections = 0;
  jobPage = "greenhouse-captcha";
  onPost = async () => formFixture("greenhouse-confirm");
  contexts = [];
});

const specs = new Map<string, Application["formSpec"]>();
async function fixtureSpec() {
  if (specs.has(jobPage)) return specs.get(jobPage);
  const ctx = await newContext();
  const page = await ctx.newPage();
  await page.goto(JOB_URL);
  specs.set(jobPage, await greenhouse.readForm(page));
  await ctx.close();
  return specs.get(jobPage);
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

  it("requests to loopback and private addresses never leave the browser (egress proxy)", async () => {
    goLive();
    const { token } = await mkApp();
    const c = connect(token);
    await c.ready;
    const page = await livePage();
    // https, so mixed-content blocking can't be what stops them; the test's own route passes them on to the network.
    await page.evaluate(async (port) => {
      const urls = [`https://127.0.0.1:${port}/`, `https://localhost:${port}/`, `https://[::1]:${port}/`];
      await Promise.all(urls.map((u) => fetch(u, { mode: "no-cors" }).catch(() => {})));
      await new Promise((r) => { const w = new window.WebSocket(`wss://127.0.0.1:${port}/`); w.onerror = w.onclose = r; }); // window.: vitest rewrites the bare name to the ws import
    }, sinkPort);
    expect(reached.some((u) => u.includes(`:${sinkPort}/`))).toBe(true); // they did reach the network layer
    expect(sinkConnections).toBe(0);
    c.ws.close();
    await c.closed;
  }, 60_000);

  it("a popup (target=_blank, window.open) doesn't crash anything; the session goes on", async () => {
    goLive();
    const { app, token } = await mkApp();
    const c = connect(token);
    await c.ready;
    const page = await livePage();
    // Popups need a real user gesture: these are the person's taps, relayed like any other.
    await page.evaluate(() => {
      const a = Object.assign(document.createElement("a"), { href: "https://boards.greenhouse.io/privacy", target: "_blank", id: "pp" });
      const b = Object.assign(document.createElement("button"), { type: "button", id: "wo", onclick: () => window.open("https://evil.example/") });
      a.textContent = "Privacy policy";
      b.textContent = "Open";
      for (const [el, top] of [[a, 60], [b, 100]] as const) {
        el.setAttribute("style", `position:fixed;top:${top}px;left:8px`);
        document.body.append(el);
      }
    });
    for (const sel of ["#pp", "#wo"]) {
      const box = (await page.locator(sel).boundingBox())!;
      send(c, { type: "click", x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    await new Promise((r) => setTimeout(r, 1500));
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
    expect((await get(app.id)).status).toBe("running");
    expect(page.url()).toBe(JOB_URL);
    c.ws.close();
    // The form still shows after the person's taps; it is trusted as unsent once a tapped submit would have settled (30 s).
    expect((await waitFor(() => get(app.id), (r) => r.status !== "running", 45_000)).status).toBe("needs_tap");
  }, 60_000);

  it("our submit ending unconfirmed is failed/unconfirmed at once, and the link is dead", async () => {
    goLive();
    jobPage = "greenhouse"; // no challenge showing: the bot clicks submit
    onPost = async () => "<html><body><p>Something happened.</p></body></html>";
    const { app, token } = await mkApp();
    const c = connect(token);
    expect(await c.closed).toBe(1000);
    expect(posts).toHaveLength(1);
    expect(c.texts.map((t) => JSON.parse(t).type)).not.toContain("ready");
    expect(await get(app.id)).toMatchObject({ status: "failed", reason: "unconfirmed", tapToken: null });
    expect(await connect(token).closed).toBe(4404);
  }, 60_000);

  it("the viewer closing while our submit is in flight waits for it: never back to needs_tap", async () => {
    goLive();
    jobPage = "greenhouse";
    // The POST hangs, then the form comes back (e.g. a re-render): it may still have reached the employer.
    onPost = async () => (await new Promise((r) => setTimeout(r, 3000)), formFixture("greenhouse"));
    const { app, token } = await mkApp();
    const c = connect(token);
    await waitFor(async () => posts.length, (n) => n > 0);
    c.ws.close();
    const r = await waitFor(() => get(app.id), (r) => r.status !== "running", 45_000);
    expect(r).toMatchObject({ status: "failed", reason: "unconfirmed", tapToken: null });
    expect(posts).toHaveLength(1);
  }, 60_000);

  it("a reworded question (same hash) goes back to preparing, counted as an attempt, before anything is filled", async () => {
    goLive();
    const spec = structuredClone(await fixtureSpec())!;
    spec.fields.find((f) => f.id === "question_70262906")!.label = "Do you agree to a credit check?";
    const { app, token } = await mkApp({ formSpec: spec, attempts: 1 });
    const c = connect(token);
    expect(await c.closed).toBe(1000);
    expect(await get(app.id)).toMatchObject({ status: "preparing", attempts: 2, tapToken: null });
    expect(posts).toEqual([]);
    const again = await mkApp({ formSpec: spec, attempts: 2 }); // past the retry limit: skipped, as runSubmit does
    expect(await connect(again.token).closed).toBe(1000);
    expect(await get(again.app.id)).toMatchObject({ status: "skipped", reason: "form-changed", attempts: 3 });
  }, 30_000);

  it("a taken port fails start cleanly", async () => {
    await expect(startLiveView({ port: lv.port })).rejects.toThrow(/EADDRINUSE/);
  });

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

  it("egress proxy: a redirect from an allowed origin to another loopback port is refused", async () => {
    const hits: string[] = [];
    const fixture = createServer((req, res) => {
      hits.push(req.url ?? "");
      if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end('<img src="/r?img"><iframe src="/r?frame"></iframe><script>fetch("/r?fetch").catch(() => {})</script>');
      res.writeHead(302, { location: `${sinkOrigin}stolen` }).end();
    });
    await new Promise<void>((r) => fixture.listen(0, "127.0.0.1", r));
    const origin = `127.0.0.1:${(fixture.address() as AddressInfo).port}`;
    const proxy = await startEgressProxy({ allow: [origin] }); // test-only allowlist: exactly the fixture origin
    const ctx = await browser.newContext({ proxy: { server: proxy.server, bypass: "<-loopback>" } });
    try {
      const page = await ctx.newPage();
      await page.goto(`http://${origin}/`);
      await waitFor(async () => hits.length, (n) => n >= 4, 5_000);
      expect(hits).toEqual(expect.arrayContaining(["/", "/r?img", "/r?frame", "/r?fetch"]));
      await new Promise((r) => setTimeout(r, 500));
      expect(sinkHits).toBe(0);
      expect(sinkConnections).toBe(0);
    } finally {
      await ctx.close();
      await proxy.close();
      await new Promise((r) => fixture.close(r));
    }
  }, 30_000);

  it("egress proxy: CONNECT to a private address or name is refused; the allowed origin is not", async () => {
    const lookup = async (h: string) => (h === "intranet.example.test" ? ["10.0.0.5"] : ["198.51.100.7"]);
    const proxy = await startEgressProxy({ lookup, allow: [`127.0.0.1:${sinkPort}`] });
    const { hostname, port } = new URL(proxy.server);
    const connectStatus = (target: string) =>
      new Promise<number>((resolve, reject) => {
        const req = httpRequest({ host: hostname, port, method: "CONNECT", path: target });
        req.on("connect", (res, socket) => { socket.destroy(); resolve(res.statusCode ?? 0); });
        req.on("error", reject);
        req.end();
      });
    try {
      for (const t of ["10.0.0.5:443", "169.254.169.254:80", "[::1]:443", "[64:ff9b::a00:5]:443", `localhost:${sinkPort}`, "intranet.example.test:443", "db.railway.internal:5432", `127.0.0.2:${sinkPort}`]) {
        expect(await connectStatus(t), t).toBe(403);
      }
      expect(sinkConnections).toBe(0);
      expect(await connectStatus(`127.0.0.1:${sinkPort}`)).toBe(200);
      for (const t of ["public.example.test:22", "public.example.test:25", "198.51.100.7:5432"]) expect(await connectStatus(t), t).toBe(403); // only 80 and 443
    } finally {
      await proxy.close();
    }
  });

  it("egress proxy: an idle client socket and an idle CONNECT tunnel are closed after the timeout", async () => {
    const proxy = await startEgressProxy({ allow: [`127.0.0.1:${sinkPort}`], idleMs: 200 });
    const { hostname, port } = new URL(proxy.server);
    const closedWithin = (s: Socket, ms: number) =>
      new Promise<boolean>((resolve) => {
        const t = setTimeout(() => resolve(false), ms);
        s.on("close", () => { clearTimeout(t); resolve(true); });
        s.on("error", () => {});
      });
    try {
      const idle = tcpConnect(Number(port), hostname); // connected, never sends a byte
      expect(await closedWithin(idle, 2_000)).toBe(true);

      const tunnel = await new Promise<Socket>((resolve, reject) => {
        const req = httpRequest({ host: hostname, port, method: "CONNECT", path: `127.0.0.1:${sinkPort}` });
        req.on("connect", (res, socket) => (res.statusCode === 200 ? resolve(socket) : reject(new Error(`${res.statusCode}`))));
        req.on("error", reject);
        req.end();
      });
      expect(await closedWithin(tunnel, 2_000)).toBe(true);
    } finally {
      await proxy.close();
    }
  });

  it("egress proxy: an upstream reset mid-body destroys the client response (never looks complete)", async () => {
    const upstream = createServer((_req, res) => {
      res.writeHead(200, { "content-length": "1000" });
      res.write("partial");
      setTimeout(() => res.socket?.destroy(), 50); // reset before the promised 1000 bytes
    });
    await new Promise<void>((r) => upstream.listen(0, "127.0.0.1", r));
    const origin = `127.0.0.1:${(upstream.address() as AddressInfo).port}`;
    const proxy = await startEgressProxy({ allow: [origin] });
    const { hostname, port } = new URL(proxy.server);
    try {
      const outcome = await new Promise<string>((resolve) => {
        const req = httpRequest({ host: hostname, port, path: `http://${origin}/` }, (res) => {
          expect(res.statusCode).toBe(200);
          res.on("data", () => {});
          res.on("end", () => resolve("end"));
          res.on("aborted", () => resolve("aborted"));
          res.on("error", () => resolve("aborted"));
        });
        req.on("error", () => resolve("aborted"));
        req.end();
      });
      expect(outcome).toBe("aborted");
    } finally {
      await proxy.close();
      await new Promise((r) => upstream.close(r));
    }
  });

  it("isPrivateAddress covers loopback, private, link-local and metadata addresses", () => {
    for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::7f00:1", "64:ff9b::a00:1", "2002:a00:1::", "2001:0::1", "100::1"]) {
      expect(isPrivateAddress(a), a).toBe(true);
    }
    for (const a of ["198.51.100.7", "8.8.8.8", "2606:4700::1111"]) expect(isPrivateAddress(a), a).toBe(false);
  });
});
