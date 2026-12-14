import { fileURLToPath } from "node:url";
import { claimNext, closeDb, companies, db, expireStale, profiles } from "@cvbot/db";
import { closeApplyBrowser, getApplyBrowser, runPrepare, runSubmit, type ApplyDeps } from "./apply.ts";
import { ingestCompany } from "./ingest.ts";
import { startLiveView, type LiveView } from "./liveview.ts";
import { runDigests } from "./notify.ts";
import { scoreNewMatches } from "./match.ts";
import { planAuto } from "./planner.ts";
import { closeBrowser } from "./render.ts";

const CONCURRENCY = 2;
const MIN = 60_000;

let timers: NodeJS.Timeout[] = [];
const inFlight = new Set<Promise<void>>();
let stopping = false;
let claiming = false;
let liveView: Promise<LiveView | null> | undefined;

/** Claims up to CONCURRENCY applications and runs each in the background. */
async function dispatch(deps: Partial<ApplyDeps>) {
  if (claiming) return;
  claiming = true;
  try {
    while (!stopping && inFlight.size < CONCURRENCY) {
      const app = await claimNext(["preparing", "queued"]);
      if (!app) break;
      const p: Promise<void> = (app.status === "preparing" ? runPrepare(app, deps) : runSubmit(app, deps))
        .catch((e) => console.error(`apply ${app.id} failed`, e))
        .finally(() => inFlight.delete(p));
      inFlight.add(p);
    }
  } finally {
    claiming = false;
  }
}

async function ingestAll() {
  for (const { id } of await db().select({ id: companies.id }).from(companies)) {
    await ingestCompany(id).catch((e) => console.error(`ingest ${id} failed`, e));
  }
}

async function matchAndPlan() {
  for (const { userId } of await db().select({ userId: profiles.userId }).from(profiles)) {
    await scoreNewMatches(userId).catch((e) => console.error(`scoring ${userId} failed`, e));
  }
  await planAuto().catch((e) => console.error("planAuto failed", e));
}

/**
 * Launches and closes the apply browser once. A Chromium that can't start (e.g. its sandbox on a host that blocks
 * user namespaces, R38) is one clear line and a non-zero exit, not a worker that fails every application.
 */
export async function probeChromium(
  launch: () => Promise<unknown> = async () => { await getApplyBrowser(); await closeApplyBrowser(); },
  exit: (code: number) => void = process.exit,
): Promise<void> {
  try {
    await launch();
  } catch {
    console.error(`Chromium failed to start (CHROMIUM_SANDBOX=${process.env.CHROMIUM_SANDBOX ?? ""}); see README 'Chromium sandbox'`);
    exit(1);
  }
}

/** Runs `fn` now and every `ms`; each job logs its own errors and never overlaps itself. */
function every(name: string, ms: number, fn: () => Promise<void>) {
  let running = false;
  const run = async () => {
    if (running || stopping) return;
    running = true;
    try {
      await fn();
    } catch (e) {
      console.error(`${name} failed`, e);
    } finally {
      running = false;
    }
  };
  void run();
  timers.push(setInterval(run, ms));
}

/** `probe: false` skips the Chromium start-up check (tests). */
export async function start(deps: Partial<ApplyDeps> = {}, { probe = true }: { probe?: boolean } = {}): Promise<void> {
  if (probe) await probeChromium();
  stopping = false;
  every("dispatch", 5_000, () => dispatch(deps));
  every("ingest", 6 * 60 * MIN, ingestAll);
  every("match", 15 * MIN, matchAndPlan);
  every("expire", 5 * MIN, expireStale); // its own timer: the stuck-`running` sweep never waits behind scoring
  every("digest", 15 * MIN, () => runDigests(new Date())); // sends once per user per day after 08:00 UTC
  liveView = startLiveView().catch((e) => (console.error("live view server failed to start", e), null)); // LIVE_VIEW_PORT
}

/** Stops claiming, ends live sessions, waits up to 60 s for in-flight applications, then closes both browsers. */
export async function stop(): Promise<void> {
  stopping = true;
  for (const t of timers) clearInterval(t);
  timers = [];
  await (await liveView)?.close(); // each open session ends by its own rules: never left `running`
  liveView = undefined;
  let timeout: NodeJS.Timeout | undefined;
  await Promise.race([
    Promise.allSettled([...inFlight]),
    new Promise((r) => (timeout = setTimeout(r, 60_000))),
  ]);
  clearTimeout(timeout);
  await closeBrowser();
  await closeApplyBrowser();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // One stray rejection (say, from a browser callback) must not exit the worker and strand rows in `running`.
  process.on("unhandledRejection", (e) => console.error("unhandled rejection:", (e as Error)?.name, (e as Error)?.message?.split("\n")[0]));
  void start();
  process.once("SIGTERM", () => {
    void stop().finally(async () => {
      await closeDb();
      process.exit(0);
    });
  });
}
