// One-tap live view (Task 15). An application in needs_tap is re-run in a worker browser and streamed to the user's
// phone; the person completes the employer's check themselves. We never solve, bypass or touch a challenge: we stream
// the page and relay that person's taps and keys. The URL's token is the only credential (R36), so it is never logged.
import { lookup as dnsLookup } from "node:dns/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, request as httpRequest, type IncomingMessage } from "node:http";
import { BlockList, connect as netConnect, isIP, type AddressInfo, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import type { BrowserContext, BrowserContextOptions, CDPSession, Page } from "playwright";
import { WebSocketServer, type WebSocket } from "ws";
import { z } from "zod";
import { applications, db, transition, type Application, type ApplicationStatus } from "@cvbot/db";
import { detectClosed, formChanged, isLive } from "./adapters/common.ts";
import { adapterFor } from "./adapters/index.ts";
import type { Adapter, FormState, SubmitResult } from "./adapters/types.ts";
import { getApplyBrowser, load, MAX_ATTEMPTS, screenshot, waitForForm } from "./apply.ts";
import { isAllowedApplyUrl } from "./feeds/url.ts";
import { readFile } from "./render.ts";

const MAX_SESSIONS = 3; // R35
const IDLE_MS = 10 * 60_000;
const CAP_MS = 20 * 60_000; // R34: under expireStale's 30-minute sweep of stuck `running` rows
const POLL_MS = 1_000;
const SETTLE_MS = 30_000; // submitForm's wait after its click: until then a tapped submit may still be in flight
const MAX_MESSAGE_BYTES = 4096;
const MAX_MESSAGES_PER_SECOND = 30;
const MAX_BUFFERED = 2 * 1024 * 1024; // a slow phone skips frames instead of queueing them
const VIEWPORT = { width: 1024, height: 1366 }; // portrait, so a phone shows the form at a readable size
const TOKEN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url
const MAX_QUEUED = 10; // input waiting to be dispatched; more is dropped
const PROXY_IDLE_MS = 60_000; // an egress connection with no traffic for this long is dropped
const PROXY_PORTS = [80, 443]; // web traffic only: no SSH, SMTP or database ports through the proxy
const KEYS = ["Enter", "Tab", "Backspace", "Delete", "Escape", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"] as const;

/** The only messages a viewer may send: coordinates are frame pixels (frames are viewport-sized, so CSS pixels). */
const Message = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), x: z.number(), y: z.number() }),
  z.object({ type: z.literal("key"), key: z.enum(KEYS) }),
  z.object({ type: z.literal("type"), text: z.string().min(1).max(500) }),
]);
type Message = z.infer<typeof Message>;

export type LiveDeps = {
  /** A fresh context per session, created with `options` (the egress proxy); the live view adds its own route guard. */
  newContext: (options: BrowserContextOptions) => Promise<BrowserContext>;
  /** Resolves a host name to its addresses (the egress proxy refuses any private one). */
  lookup: (host: string) => Promise<string[]>;
  /** Test only: "host:port" pairs the egress proxy lets through even though they are private (a local fixture). */
  allow: string[];
};
const defaults: LiveDeps = {
  newContext: async (options) =>
    (await getApplyBrowser()).newContext({ viewport: VIEWPORT, serviceWorkers: "block", acceptDownloads: false, ...options }),
  lookup: async (host) => (await dnsLookup(host, { all: true })).map((a) => a.address),
  allow: [],
};

// R35: the user drives a real browser on our network, so nothing private is reachable from it.
const PRIVATE = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], // link-local + metadata
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) PRIVATE.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 96], // ::, ::1 and IPv4-compatible
  ["64:ff9b::", 96], ["64:ff9b:1::", 48], // NAT64: could reach a private IPv4 address
  ["100::", 64], ["2001::", 32], ["2002::", 16], // discard, Teredo, 6to4 (tunnel to embedded IPv4)
  ["fc00::", 7], ["fec0::", 10], ["fe80::", 10], ["ff00::", 8],
] as const) PRIVATE.addSubnet(net, bits, "ipv6");

/** True for loopback, private, CGNAT, link-local (cloud metadata), multicast and reserved addresses; BlockList also
 * applies the IPv4 rules to IPv4-mapped IPv6 addresses (::ffff:127.0.0.1). */
export function isPrivateAddress(address: string): boolean {
  const v = isIP(address);
  return v === 4 ? PRIVATE.check(address, "ipv4") : v === 6 ? PRIVATE.check(address, "ipv6") : false;
}

const localName = (h: string) => !h.includes(".") || /(?:^|\.)(?:localhost|internal|local)$/.test(h); // *.railway.internal

export type EgressProxy = { server: string; close: () => Promise<void> };

/**
 * R35: an HTTP + CONNECT proxy every live-view request goes through. It resolves each host itself, refuses private,
 * loopback, link-local (metadata), CGNAT and special-range addresses and local-only names, and connects to the exact
 * address it checked. So redirects, subresources, WebSockets and DNS rebinding can't reach our network.
 */
export async function startEgressProxy({
  lookup = defaults.lookup,
  allow = [],
  idleMs = PROXY_IDLE_MS, // test only: a shorter idle timeout
}: Partial<Pick<LiveDeps, "lookup" | "allow"> & { idleMs: number }> = {}): Promise<EgressProxy> {
  const sockets = new Set<Socket>();
  /** The one address to connect to, or null when refused. */
  async function resolve(host: string, port: number): Promise<string | null> {
    const h = host.replace(/^\[|\]$/g, "").toLowerCase();
    const addresses = isIP(h) ? [h] : await lookup(h).catch(() => [] as string[]);
    if (allow.includes(`${h}:${port}`)) return addresses[0] ?? null;
    if (!PROXY_PORTS.includes(port)) return null;
    if ((!isIP(h) && localName(h)) || !addresses.length || addresses.some(isPrivateAddress)) return null;
    return addresses[0];
  }
  const server = createServer(async (req, res) => {
    // Plain http: the request line carries the absolute URL.
    let u: URL;
    try {
      u = new URL(req.url ?? "");
    } catch {
      return void res.writeHead(400).end();
    }
    const port = Number(u.port || 80);
    const ip = u.protocol === "http:" ? await resolve(u.hostname, port) : null;
    if (!ip) return void res.writeHead(403).end();
    const headers = { ...req.headers };
    delete headers["proxy-connection"];
    delete headers["proxy-authorization"];
    const up = httpRequest({ host: ip, port, method: req.method, path: u.pathname + u.search, headers, setHost: false }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.on("aborted", () => res.destroy()); // a cut-off upstream body must not look complete to the browser
      r.on("error", () => res.destroy());
      r.pipe(res);
    });
    up.setTimeout(idleMs, () => up.destroy(new Error("upstream idle")));
    up.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
    res.on("close", () => up.destroy()); // the browser went away: so does the upstream request
    req.pipe(up);
  });
  server.on("connect", async (req: IncomingMessage, client: Socket, head: Buffer) => {
    client.on("error", () => {});
    const m = /^(.+):(\d+)$/.exec(req.url ?? "");
    const ip = m ? await resolve(m[1], Number(m[2])) : null;
    if (!m || !ip) return void client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    const up = netConnect(Number(m[2]), ip, () => {
      up.setTimeout(idleMs, () => up.destroy());
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) up.write(head);
      up.pipe(client);
      client.pipe(up);
    });
    up.on("error", () => client.destroy());
    up.on("close", () => client.destroy());
    client.on("close", () => up.destroy());
  });
  server.on("upgrade", (_req, socket: Socket) => socket.destroy()); // WebSockets come through CONNECT
  server.on("connection", (s) => {
    s.setTimeout(idleMs, () => s.destroy());
    sockets.add(s);
    s.on("close", () => sockets.delete(s));
  });
  await listen(server, 0, "127.0.0.1");
  return {
    server: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    async close() {
      for (const s of sockets) s.destroy();
      await new Promise((r) => server.close(r));
    },
  };
}

/** Resolves once listening; a taken port rejects instead of throwing an unhandled 'error' event. */
function listen(server: ReturnType<typeof createServer>, port: number, host?: string) {
  return new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => (server.off("error", reject), resolve()));
  });
}

/** A log line for an error that may be a database error: drizzle's message carries the query's parameters (the token). */
const safe = (e: unknown) => {
  const err = e as { name?: string; message?: string; cause?: { code?: string } };
  return err?.name === "DrizzleQueryError" || err?.cause ? `${err.name ?? "error"} ${err.cause?.code ?? ""}`.trim() : err?.message?.split("\n")[0];
};

export type LiveView = { port: number; close: () => Promise<void> };

/** HTTP+WS server: GET /tap/:token/ws streams one needs_tap application. */
export async function startLiveView(
  { port = Number(process.env.LIVE_VIEW_PORT ?? 8081), deps = {} }: { port?: number; deps?: Partial<LiveDeps> } = {},
): Promise<LiveView> {
  const d = { ...defaults, ...deps };
  const proxy = await startEgressProxy(d);
  // <-loopback>: Chromium otherwise sends localhost and 127.0.0.1 around the proxy.
  const contextOptions: BrowserContextOptions = { proxy: { server: proxy.server, bypass: "<-loopback>" } };
  const sessions = new Set<(why: string) => Promise<void>>();
  let slots = 0;
  let closing = false;
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES }); // bigger: closed with 1009
  const server = createServer((_, res) => res.writeHead(404).end());
  server.on("upgrade", (req, socket, head) => {
    if (closing) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => void accept(ws, req));
  });

  async function accept(ws: WebSocket, req: IncomingMessage) {
    ws.on("error", () => {}); // e.g. an oversized message; 'close' follows
    let origin: string | undefined;
    try {
      origin = new URL(process.env.PUBLIC_URL ?? "").origin;
    } catch {}
    if (!origin || req.headers.origin !== origin) return ws.close(4403);
    const token = /^\/tap\/([^/]+)\/ws$/.exec(new URL(req.url ?? "", "http://x").pathname)?.[1] ?? "";
    if (!TOKEN.test(token)) return ws.close(4404);
    if (slots >= MAX_SESSIONS) return ws.close(4429);
    slots++;
    try {
      const [app] = await db().select().from(applications).where(eq(applications.tapToken, token));
      const pending = app && (app.status === "needs_tap" || app.status === "running") && (app.tapExpiresAt?.getTime() ?? 0) > Date.now();
      if (!pending) return ws.close(4404);
      // R34: one session per application; the conditional transition is the lock.
      if (app.status === "running" || !(await transition(app.id, ["needs_tap"], "running"))) return ws.close(4409);
      await liveSession(ws, app, () => d.newContext(contextOptions), sessions);
    } catch (e) {
      console.error("live view: connect failed:", safe(e)); // never the error itself: it would carry the token
      ws.close(1011);
    } finally {
      slots--;
    }
  }

  try {
    await listen(server, port);
  } catch (e) {
    await proxy.close();
    throw e;
  }
  return {
    port: (server.address() as AddressInfo).port,
    async close() {
      closing = true;
      await Promise.allSettled([...sessions].map((end) => end("shutdown")));
      wss.close();
      await new Promise((r) => server.close(r));
      await proxy.close();
    },
  };
}

/** Runs one session to its end; never leaves the row `running` unless the database itself fails (then the sweep does). */
function liveSession(ws: WebSocket, app: Application, newContext: () => Promise<BrowserContext>, sessions: Set<(why: string) => Promise<void>>): Promise<void> {
  const live = isLive(); // R33: dry run fills and streams, relays no input and never clicks submit
  const started = Date.now();
  const spent = { tapToken: null, tapExpiresAt: null }; // single use: cleared on every end but needs_tap
  const out = (to: ApplicationStatus, patch: Parameters<typeof transition>[3] = {}) => transition(app.id, ["running"], to, patch);
  const send = (m: object) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
  let ctx: BrowserContext | undefined;
  let page: Page | undefined;
  let cdp: CDPSession | undefined;
  let adapter: Adapter | null = null;
  let dir: string | undefined;
  let timer: NodeJS.Timeout | undefined;
  let ready = false; // filled; input is relayed from here on
  let submittable = false; // the submit button may have been pressed, by us or by the person
  let settled = false; // the row was already moved
  let lastState: FormState = "gone";
  let lastStateAt = 0;
  let lastActive = started; // for the idle limit
  let lastTap = 0; // when the person's last input was dispatched; our own submit click has settled before that
  let submitting: Promise<SubmitResult> | undefined; // our own submit click and its wait (bounded by submitForm)
  let ending: Promise<void> | undefined;
  let finished!: () => void;
  const done = new Promise<void>((r) => (finished = r));

  const state = async (): Promise<FormState> => (page && adapter ? adapter.state(page).catch(() => "gone" as const) : "gone");
  const end = (why: string, known?: FormState) => (ending ??= finish(why, known));
  // A page that has left the ATS can't be read (not even while that navigation is pending): the last reading counts
  // only if no tap since could still have a submit in flight; otherwise assume it went out.
  const leftAts = () => void end("left the ATS", lastState === "form" && lastStateAt - lastTap > SETTLE_MS ? "form" : "gone");
  sessions.add(end);

  async function finish(why: string, known?: FormState) {
    clearInterval(timer);
    try {
      if (settled) return;
      // Our submit may be in flight: its own result decides first, as in runSubmit (R18/R21).
      const sent = await submitting;
      if (sent?.kind === "unconfirmed") return void (await out("failed", { ...spent, reason: "unconfirmed" }));
      if (sent?.kind === "confirmed") known = "confirmed";
      let s = known ?? (await state());
      // A form still showing just after a tap may be a submit in flight: let it settle before calling it unsent.
      while (!known && live && s === "form" && Date.now() - lastTap < SETTLE_MS) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        s = await state();
      }
      if (s === "confirmed") {
        const shot = page ? await screenshot(app.id, page) : null;
        await out("submitted", { ...spent, screenshotKey: shot, submittedAt: new Date(), reason: null });
        send({ type: "done" });
      } else if (!live) await out("skipped", { ...spent, reason: "dry-run" });
      else if (s === "form" || !submittable) {
        // Nothing went out: the person can open the link again until it expires.
        if (app.tapExpiresAt!.getTime() > Date.now()) await out("needs_tap");
        else await out("skipped", { ...spent, reason: "tap-expired" });
      } else await out("failed", { ...spent, reason: "unconfirmed" }); // R21: it may have gone through; never re-queued
    } catch (e) {
      console.error(`live view ${app.id}: ending (${why}) failed:`, safe(e));
    } finally {
      if (ws.readyState === ws.OPEN) ws.close(1000);
      await ctx?.close().catch(() => {});
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
      sessions.delete(end);
      console.log(`live view ${app.id} ended: ${why}`);
      finished();
    }
  }

  let windowStart = 0;
  let count = 0;
  let chain = Promise.resolve();
  let queued = 0;
  ws.on("close", () => void end("closed by the viewer"));
  ws.on("message", (data, binary) => {
    if (!ready || ending || !live || binary) return;
    const now = Date.now();
    if (now - windowStart >= 1000) [windowStart, count] = [now, 0];
    if (++count > MAX_MESSAGES_PER_SECOND) return;
    let m: Message;
    try {
      const r = Message.safeParse(JSON.parse(String(data)));
      if (!r.success) return;
      m = r.data;
    } catch {
      return;
    }
    if (queued >= MAX_QUEUED) return;
    queued++;
    lastActive = now;
    chain = chain.then(() => dispatch(m)).catch(() => {}).finally(() => queued--);
  });

  async function dispatch(m: Message) {
    if (!page || !cdp || ending) return;
    lastTap = Date.now();
    if (m.type === "key") return page.keyboard.press(m.key); // Input.dispatchKeyEvent, with the key's codes filled in
    if (m.type === "type") return page.keyboard.type(m.text);
    const vp = page.viewportSize() ?? VIEWPORT;
    const x = Math.min(Math.max(m.x, 0), vp.width - 1);
    const y = Math.min(Math.max(m.y, 0), vp.height - 1);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }

  let polling = false;
  async function tick() {
    if (polling || ending || !page) return;
    polling = true;
    try {
      if (!isAllowedApplyUrl(page.url())) return leftAts();
      lastState = await state();
      lastStateAt = Date.now();
      if (lastState === "confirmed") return void end("confirmed", "confirmed");
      const now = Date.now();
      if (now - lastActive > IDLE_MS) return void end("idle");
      if (now - started > CAP_MS) return void end("time cap");
    } finally {
      polling = false;
    }
  }

  // R35: the page itself never leaves the ATS (the request is not sent). Addresses are the egress proxy's job.
  async function guard(c: BrowserContext) {
    await c.route("**/*", async (route) => {
      try {
        const req = route.request();
        let frame;
        try {
          frame = req.frame();
        } catch {
          return await route.abort(); // a popup's first navigation has no frame yet; the popup itself is closed
        }
        if (req.isNavigationRequest() && frame === page?.mainFrame() && !isAllowedApplyUrl(req.url())) {
          leftAts();
          return await route.abort();
        }
        await route.fallback();
      } catch {
        await route.abort().catch(() => {});
      }
    });
  }

  void (async () => {
    try {
      if (ws.readyState !== ws.OPEN) return void end("closed by the viewer");
      const r = await load(app);
      adapter = r ? adapterFor(r.kind) : null;
      if (!r || !adapter || !r.profile || !app.content || !app.formSpec || !app.cvPdfKey) throw new Error("not ready for a live session");
      if (!isAllowedApplyUrl(r.job.url)) throw new Error("job URL is not on an ATS host");
      dir = await mkdtemp(join(tmpdir(), "cvbot-live-"));
      const cvPath = join(dir, "cv.pdf");
      await writeFile(cvPath, await readFile(app.cvPdfKey));

      ctx = await newContext();
      await guard(ctx);
      page = await ctx.newPage();
      ctx.on("page", (p) => void p.close().catch(() => {})); // popups and new tabs: the person drives this page only
      page.on("filechooser", () => {}); // handled, so no native dialog opens on Xvfb; only the CV is ever uploaded
      page.on("crash", () => void end("crash"));
      page.on("framenavigated", (f) => {
        if (f === page?.mainFrame() && !isAllowedApplyUrl(f.url())) leftAts();
      });
      cdp = await ctx.newCDPSession(page);
      cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
        if (ws.readyState === ws.OPEN && ws.bufferedAmount < MAX_BUFFERED) ws.send(Buffer.from(data, "base64"));
        void cdp?.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      });
      const vp = page.viewportSize() ?? VIEWPORT;
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: vp.width, maxHeight: vp.height });

      const response = await page.goto(r.job.url, { waitUntil: "load" });
      if (ending) return;
      if (!isAllowedApplyUrl(page.url())) throw new Error("redirected off the ATS");
      await waitForForm(page, response);
      if (await detectClosed(page, response)) {
        settled = await out("skipped", { ...spent, reason: "closed" });
        return void end("job closed");
      }
      const spec = await adapter.readForm(page);
      if (formChanged(app.formSpec, spec)) {
        // The questions changed: prepare again, counted as an attempt, as runSubmit does.
        const attempts = app.attempts + 1;
        settled = await (attempts <= MAX_ATTEMPTS
          ? out("preparing", { ...spent, attempts })
          : out("skipped", { ...spent, attempts, reason: "form-changed" }));
        return void end("form changed");
      }
      await adapter.fill(page, spec, app.content, r.profile.data, cvPath);
      if (ending) return;
      if (live) {
        // Clicks submit unless a challenge already shows (then the person completes it and presses submit).
        submittable = true;
        submitting = adapter.submit(page).catch((): SubmitResult => ({ kind: "unconfirmed" })); // may have clicked
        const sent = await submitting;
        if (sent.kind === "confirmed" || sent.kind === "unconfirmed") return void end(`submit ${sent.kind}`);
      }
      if (ending) return;
      ready = true;
      lastState = await state();
      lastActive = lastStateAt = Date.now();
      send({ type: "ready" });
      timer = setInterval(() => void tick(), POLL_MS);
    } catch (e) {
      if (!ending) console.error(`live view ${app.id}:`, safe(e));
      await end("error");
    }
  })();
  return done;
}
