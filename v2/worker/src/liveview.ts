// One-tap live view (Task 15). An application in needs_tap is re-run in a worker browser and streamed to the user's
// phone; the person completes the employer's check themselves. We never solve, bypass or touch a challenge: we stream
// the page and relay that person's taps and keys. The URL's token is the only credential (R36), so it is never logged.
import { lookup as dnsLookup } from "node:dns/promises";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { BlockList, isIP, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import type { BrowserContext, CDPSession, Page } from "playwright";
import { WebSocketServer, type WebSocket } from "ws";
import { z } from "zod";
import { applications, db, transition, type Application, type ApplicationStatus } from "@cvbot/db";
import { detectClosed, isLive } from "./adapters/common.ts";
import { adapterFor } from "./adapters/index.ts";
import type { Adapter, FormState } from "./adapters/types.ts";
import { getApplyBrowser, load, screenshot, waitForForm } from "./apply.ts";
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
const KEYS = ["Enter", "Tab", "Backspace", "Delete", "Escape", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"] as const;

/** The only messages a viewer may send: coordinates are frame pixels (frames are viewport-sized, so CSS pixels). */
const Message = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), x: z.number(), y: z.number() }),
  z.object({ type: z.literal("key"), key: z.enum(KEYS) }),
  z.object({ type: z.literal("type"), text: z.string().min(1).max(500) }),
]);
type Message = z.infer<typeof Message>;

export type LiveDeps = {
  /** A fresh context per session; the live view adds its own request guard to it. */
  newContext: () => Promise<BrowserContext>;
  /** Resolves a host name to its addresses (the request guard refuses any private one). */
  lookup: (host: string) => Promise<string[]>;
};
const defaults: LiveDeps = {
  newContext: async () =>
    (await getApplyBrowser()).newContext({ viewport: VIEWPORT, serviceWorkers: "block", acceptDownloads: false }),
  lookup: async (host) => (await dnsLookup(host, { all: true })).map((a) => a.address),
};

// R35: the user drives a real browser on our network, so nothing private is reachable from it.
const PRIVATE = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], // link-local + metadata
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) PRIVATE.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 127], // :: and ::1
  ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) PRIVATE.addSubnet(net, bits, "ipv6");

/** True for loopback, private, CGNAT, link-local (cloud metadata), multicast and reserved addresses; BlockList also
 * applies the IPv4 rules to IPv4-mapped IPv6 addresses (::ffff:127.0.0.1). */
export function isPrivateAddress(address: string): boolean {
  const v = isIP(address);
  return v === 4 ? PRIVATE.check(address, "ipv4") : v === 6 ? PRIVATE.check(address, "ipv6") : false;
}

/**
 * A host is refused if it is a private literal, a local-only name, or resolves to any private address.
 * shortcut: Chromium resolves again on connect, so a DNS-rebinding host can still flip between our check and the
 * fetch; upgrade to an egress proxy or network policy that refuses private ranges if that matters.
 */
async function blockedHost(hostname: string, lookup: LiveDeps["lookup"]): Promise<boolean> {
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(h)) return isPrivateAddress(h);
  if (!h.includes(".") || /(?:^|\.)(?:localhost|internal|local)$/.test(h)) return true; // incl. *.railway.internal
  try {
    const all = await lookup(h);
    return all.length === 0 || all.some(isPrivateAddress);
  } catch {
    return true; // fail closed
  }
}

export type LiveView = { port: number; close: () => Promise<void> };

/** HTTP+WS server: GET /tap/:token/ws streams one needs_tap application. */
export async function startLiveView(
  { port = Number(process.env.LIVE_VIEW_PORT ?? 8081), deps = {} }: { port?: number; deps?: Partial<LiveDeps> } = {},
): Promise<LiveView> {
  const d = { ...defaults, ...deps };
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
      await liveSession(ws, app, d, sessions);
    } catch (e) {
      console.error("live view: connect failed", e);
      ws.close(1011);
    } finally {
      slots--;
    }
  }

  await new Promise<void>((r) => server.listen(port, r));
  return {
    port: (server.address() as AddressInfo).port,
    async close() {
      closing = true;
      await Promise.allSettled([...sessions].map((end) => end("shutdown")));
      wss.close();
      await new Promise((r) => server.close(r));
    },
  };
}

/** Runs one session to its end; never leaves the row `running` unless the database itself fails (then the sweep does). */
function liveSession(ws: WebSocket, app: Application, d: LiveDeps, sessions: Set<(why: string) => Promise<void>>): Promise<void> {
  const live = isLive(); // R33: dry run fills and streams, relays no input and never clicks submit
  const started = Date.now();
  const spent = { tapToken: null, tapExpiresAt: null }; // single use: cleared on every end but needs_tap
  const out = (to: ApplicationStatus, patch: Parameters<typeof transition>[3] = {}) => transition(app.id, ["running"], to, patch);
  const send = (m: object) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
  const hosts = new Map<string, Promise<boolean>>();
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
  let lastTap = 0; // the person's last relayed input; our own submit click has settled before input is relayed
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
      console.error(`live view ${app.id}: ending (${why}) failed`, e);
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
    lastActive = lastTap = now;
    chain = chain.then(() => dispatch(m)).catch(() => {});
  });

  async function dispatch(m: Message) {
    if (!page || !cdp || ending) return;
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

  async function guard(c: BrowserContext) {
    const blocked = (host: string) => {
      let b = hosts.get(host);
      if (!b) hosts.set(host, (b = blockedHost(host, d.lookup)));
      return b;
    };
    await c.route("**/*", async (route) => {
      const req = route.request();
      let u: URL;
      try {
        u = new URL(req.url());
      } catch {
        return route.abort();
      }
      // R35: the page itself never leaves the ATS; the request is not sent.
      if (req.isNavigationRequest() && req.frame().parentFrame() === null && !isAllowedApplyUrl(u.href)) {
        leftAts();
        return route.abort();
      }
      return (await blocked(u.hostname)) ? route.abort("addressunreachable") : route.fallback();
    });
    await c.routeWebSocket(/.*/, async (w) => {
      if (await blocked(new URL(w.url()).hostname)) return w.close();
      w.connectToServer();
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

      ctx = await d.newContext();
      await guard(ctx);
      page = await ctx.newPage();
      ctx.on("page", (p) => void p.close().catch(() => {})); // popups and new tabs: the person drives this page only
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
      if (spec.hash !== app.formSpec.hash) {
        settled = await out("preparing", spent); // the questions changed: prepare again, as runSubmit does
        return void end("form changed");
      }
      await adapter.fill(page, spec, app.content, r.profile.data, cvPath);
      if (live) {
        // Clicks submit unless a challenge already shows (then the person completes it and presses submit).
        submittable = true;
        if ((await adapter.submit(page)).kind === "confirmed") return void end("confirmed", "confirmed");
      }
      if (ending) return;
      ready = true;
      lastState = await state();
      lastActive = lastStateAt = Date.now();
      send({ type: "ready" });
      timer = setInterval(() => void tick(), POLL_MS);
    } catch (e) {
      if (!ending) console.error(`live view ${app.id}`, e);
      await end("error");
    }
  })();
  return done;
}
