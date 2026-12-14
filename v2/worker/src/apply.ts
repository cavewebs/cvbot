import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { chromium, type Browser, type Page, type Response } from "playwright";
import {
  applications,
  companies,
  db,
  jobs,
  preferences,
  profiles,
  savedAnswers,
  transition,
  type Application,
  type ApplicationStatus,
} from "@cvbot/db";
import type { AppContent, FormField, FormSpec } from "@cvbot/db/src/types.ts";
import { detectClosed, MissingAnswer } from "./adapters/common.ts";
import { adapterFor } from "./adapters/index.ts";
import type { Adapter, AtsKind } from "./adapters/types.ts";
import { isAllowedApplyUrl } from "./feeds/url.ts";
import { isConsentField, normaliseQuestion, prepareContent } from "./tailor.ts";
import { readFile, renderCvPdf, storeFile } from "./render.ts";

const DAY = 86_400_000;
const MAX_ATTEMPTS = 2; // retries after a failure; then skipped
const HOST_GAP_MS = 20_000;

type Session = { page: Page; response: Response | null; close: () => Promise<void> };
export type ApplyDeps = {
  adapterFor: (kind: AtsKind) => Adapter | null;
  openPage: (url: string) => Promise<Session>;
  detectClosed: (page: Page, response: Response | null) => Promise<boolean>;
  now: () => number;
  onChallenge: (appId: string) => Promise<void>;
  sleep: (ms: number) => Promise<void>;
};

// A separate headed browser for employer pages (Xvfb in Docker); render.ts's headless one is for PDFs only.
let applyBrowser: Promise<Browser> | undefined;
const getApplyBrowser = () =>
  (applyBrowser ??= chromium.launch({ headless: false }).then(
    (b) => { b.on("disconnected", () => { applyBrowser = undefined; }); return b; },
    (e) => { applyBrowser = undefined; throw e; },
  ));
export async function closeApplyBrowser() {
  const b = applyBrowser;
  applyBrowser = undefined;
  if (b) await (await b).close().catch(() => {});
}

/** openPage refused the URL: not https on an ATS host. */
class BadUrl extends Error {}

/** The page must still be on the ATS: goto follows redirects (e.g. to a company's own careers site) and scripts can navigate. */
function assertOnAts(page: Page) {
  if (!isAllowedApplyUrl(page.url())) throw new BadUrl(page.url());
}

/** Ashby renders its form after load, and detectClosed reads a page without a file input as closed: give it time. */
export async function waitForForm(page: Page, response: Response | null, timeout = 15_000) {
  if (response?.status() === 404) return;
  await page.locator("input[type=file]").first().waitFor({ state: "attached", timeout }).catch(() => {});
}

const defaults: ApplyDeps = {
  adapterFor,
  async openPage(url) {
    if (!isAllowedApplyUrl(url)) throw new BadUrl(url); // defence in depth: never browse anywhere else
    const ctx = await (await getApplyBrowser()).newContext(); // one context per session
    try {
      const page = await ctx.newPage();
      const response = await page.goto(url, { waitUntil: "load" });
      if (!isAllowedApplyUrl(page.url())) throw new BadUrl(page.url()); // redirected off the ATS; ctx closed below
      await waitForForm(page, response);
      return { page, response, close: () => ctx.close() };
    } catch (e) {
      await ctx.close();
      throw e;
    }
  },
  detectClosed,
  now: () => Date.now(), // not `Date.now`: that captures the function, so fake timers in tests couldn't replace it
  onChallenge: async () => {}, // Task 14 wires sendTapNow (R2)
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

// shortcut: in-process only, move to a db lock if more than one worker process runs.
const hostQueue = new Map<string, Promise<void>>();
const hostLastStart = new Map<string, number>();

/** One browser session per ATS host at a time, and at least 20 s between session starts on a host. */
async function withSession<T>(d: ApplyDeps, url: string, fn: (s: Session) => Promise<T>): Promise<T> {
  const host = new URL(url).hostname;
  const prev = hostQueue.get(host) ?? Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const tail = prev.then(() => mine);
  hostQueue.set(host, tail);
  try {
    await prev;
    const wait = (hostLastStart.get(host) ?? -Infinity) + HOST_GAP_MS - d.now();
    if (wait > 0) await d.sleep(wait);
    hostLastStart.set(host, d.now());
    const s = await d.openPage(url);
    try {
      return await fn(s);
    } finally {
      await s.close().catch(() => {});
    }
  } finally {
    release();
    if (hostQueue.get(host) === tail) hostQueue.delete(host);
  }
}

async function load(app: Application) {
  const [row] = await db()
    .select({ job: jobs, kind: companies.atsKind, mode: preferences.mode, profile: profiles })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .leftJoin(preferences, eq(preferences.userId, sql`${app.userId}::uuid`))
    .leftJoin(profiles, eq(profiles.userId, sql`${app.userId}::uuid`))
    .where(eq(jobs.id, app.jobId));
  return row;
}

const unansweredOf = (fields: FormField[]) => fields.map(({ id, label }) => ({ id, label }));

/** Retry rule: attempts+1, back to `retryTo` while attempts <= 2, otherwise skipped with the error. */
function retryOrSkip(app: Application, from: ApplicationStatus, retryTo: ApplicationStatus, message: string) {
  const attempts = app.attempts + 1;
  return attempts <= MAX_ATTEMPTS
    ? transition(app.id, [from], retryTo, { attempts, reason: `error: ${message}` })
    : transition(app.id, [from], "skipped", { attempts, reason: `error: ${message}` });
}

/** preparing → needs_input | ready_for_review | queued | skipped. */
export async function runPrepare(app: Application, deps: Partial<ApplyDeps> = {}): Promise<void> {
  const d = { ...defaults, ...deps };
  const skip = (reason: string) => transition(app.id, ["preparing"], "skipped", { reason });
  try {
    const r = await load(app);
    const adapter = r && d.adapterFor(r.kind);
    if (!adapter) return void (await skip("unsupported-ats"));
    if (!r.profile) return void (await skip("no-profile"));
    if (r.job.closedAt) return void (await skip("closed"));
    const spec = await withSession(d, r.job.url, async (s) =>
      (await d.detectClosed(s.page, s.response)) ? null : (assertOnAts(s.page), adapter.readForm(s.page)),
    );
    if (!spec) return void (await skip("closed"));

    // R17: contact, CV and cover-letter fields are the adapter's; they don't go to the LLM or count as unanswered.
    const auto = new Set(adapter.autoFilledIds(spec));
    const saved = await db()
      .select({ questionKey: savedAnswers.questionKey, answer: savedAnswers.answer })
      .from(savedAnswers)
      .where(eq(savedAnswers.userId, app.userId));
    const p = r.profile;
    const { content, unanswered } = await prepareContent(p.data, p.standingAnswers, saved, r.job, {
      ...spec,
      fields: spec.fields.filter((f) => !auto.has(f.id)),
    });
    // The user's own answers for this application win. Keyed by question text: an answer (consent above all) given to
    // one wording is never filled into a field whose question changed under the same id, nor into a changed option list.
    const userAnswers = app.content?.userAnswers ?? {};
    for (const f of spec.fields) {
      const a = userAnswers[normaliseQuestion(f.label)];
      if (a && f.type !== "file" && (!f.options?.length || f.options.includes(a))) content.answers[f.id] = a;
    }
    const left = unanswered.filter((f) => !content.answers[f.id]);
    // A required letter field with no letter (tailoring dropped it) and no user text: ask now, not after a submit-time load.
    const letter = spec.fields.find((f) => f.id === adapter.coverLetterId?.(spec));
    if (letter?.required && !content.coverLetter && !content.answers[letter.id]) left.push(letter);
    const stored: AppContent = { ...content, ...(Object.keys(userAnswers).length && { userAnswers }) };
    const preparedAt = new Date(d.now());

    if (left.some((f) => f.type === "file")) return void (await skip("needs-upload")); // R22: we only ever upload the CV
    if (left.length) {
      await transition(app.id, ["preparing"], "needs_input", {
        formSpec: spec,
        content: { ...stored, unanswered: unansweredOf(left) },
        preparedAt,
        inputExpiresAt: new Date(d.now() + 3 * DAY),
        reason: null,
      });
      return;
    }
    const key = `cv/${app.id}.pdf`;
    await storeFile(key, await renderCvPdf(p.data, content.cvText), "application/pdf");
    await transition(app.id, ["preparing"], r.mode === "review" ? "ready_for_review" : "queued", {
      formSpec: spec,
      content: stored,
      cvPdfKey: key,
      preparedAt,
      reason: null,
    });
  } catch (e) {
    console.error(`runPrepare ${app.id}`, e);
    if (e instanceof BadUrl) return void (await skip("bad-url"));
    await retryOrSkip(app, "preparing", "preparing", (e as Error).message);
  }
}

/** queued → running → submitted | skipped | needs_tap | needs_input | failed | queued (retry) | preparing. */
export async function runSubmit(app: Application, deps: Partial<ApplyDeps> = {}): Promise<void> {
  const d = { ...defaults, ...deps };
  const r = await load(app);
  const adapter = r && d.adapterFor(r.kind);
  if (!adapter) return void (await transition(app.id, ["queued"], "skipped", { reason: "unsupported-ats" }));
  if (r.job.closedAt) return void (await transition(app.id, ["queued"], "skipped", { reason: "closed" }));
  // Stale preparation: the profile changed after the content was made.
  if (!r.profile || !app.preparedAt || !app.formSpec || !app.content || !app.cvPdfKey || r.profile.updatedAt > app.preparedAt) {
    return void (await transition(app.id, ["queued"], "preparing"));
  }
  // R16: claim the row as running before opening anything; a worker whose lease lapsed loses here.
  if (!(await transition(app.id, ["queued"], "running"))) return;
  const out = (to: ApplicationStatus, patch: Parameters<typeof transition>[3] = {}) => transition(app.id, ["running"], to, patch);
  const shot = async (page: Page) => {
    const key = `screens/${app.id}.png`;
    try {
      await storeFile(key, await page.screenshot({ fullPage: true }), "image/png");
      return key;
    } catch (e) {
      console.error(`screenshot ${app.id}`, e);
      return null;
    }
  };
  const content = app.content;
  const prepared: FormSpec = app.formSpec;
  let clicked = false;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), "cvbot-"));
    const cvPath = join(dir, "cv.pdf");
    await writeFile(cvPath, await readFile(app.cvPdfKey));
    await withSession(d, r.job.url, async ({ page, response }) => {
      if (await d.detectClosed(page, response)) return void (await out("skipped", { reason: "closed" }));
      assertOnAts(page);
      const spec = await adapter.readForm(page);
      if (spec.hash !== prepared.hash) {
        // Counted as an attempt: a form that changes on every visit would otherwise re-prepare (LLM calls) forever.
        const attempts = app.attempts + 1;
        await (attempts <= MAX_ATTEMPTS ? out("preparing", { attempts }) : out("skipped", { attempts, reason: "form-changed" }));
        return;
      }
      try {
        await adapter.fill(page, spec, content, r.profile!.data, cvPath);
      } catch (e) {
        if (!(e instanceof MissingAnswer)) throw e;
        const missing = spec.fields.filter((f) => e.fieldIds.includes(f.id));
        if (missing.some((f) => f.type === "file")) return void (await out("skipped", { reason: "needs-upload" }));
        await out("needs_input", {
          content: { ...content, unanswered: unansweredOf(missing) },
          inputExpiresAt: new Date(d.now() + 3 * DAY),
        });
        return;
      }
      assertOnAts(page); // a page script may have navigated away after load: nothing is clicked off the ATS
      clicked = true; // from here on the click may have happened: never retry
      const res = await adapter.submit(page);
      switch (res.kind) {
        case "confirmed":
          await out("submitted", { screenshotKey: await shot(page), submittedAt: new Date(d.now()), reason: null });
          return;
        case "dry_run": // R1: dev runs never look submitted
          await out("skipped", { screenshotKey: await shot(page), reason: "dry-run" });
          return;
        case "challenge":
          if (await out("needs_tap", { tapToken: randomBytes(32).toString("base64url"), tapExpiresAt: new Date(d.now() + DAY) })) {
            await d.onChallenge(app.id); // Task 15's live view reopens the page
          }
          return;
        case "closed":
          await out("skipped", { reason: "closed" });
          return;
        case "unconfirmed": // R21: terminal, attempts unchanged
          await out("failed", { reason: "unconfirmed" });
          return;
        case "error":
          await retryOrSkip(app, "running", "queued", res.message);
          return;
      }
    });
  } catch (e) {
    console.error(`runSubmit ${app.id}`, e);
    if (clicked) await out("failed", { reason: "unconfirmed" });
    else if (e instanceof BadUrl) await out("skipped", { reason: "bad-url" });
    else await retryOrSkip(app, "running", "queued", (e as Error).message);
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}

/** Takes the user's answers for their own needs_input application, remembers reusable ones and re-prepares. */
export async function answerInput(userId: string, appId: string, answers: Record<string, string>): Promise<void> {
  const [row] = await db()
    .select({ app: applications, kind: companies.atsKind })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(applications.id, appId), eq(applications.userId, userId)));
  const app = row?.app;
  if (!app || app.status !== "needs_input" || !app.content) throw new Error("application is not waiting for input");
  const asked = new Map((app.content.unanswered ?? []).map((u) => [u.id, u.label]));
  const spec = app.formSpec ?? { fields: [], hasCoverLetter: false, hash: "" };
  const fields = new Map(spec.fields.map((f) => [f.id, f]));
  for (const [id, a] of Object.entries(answers)) {
    if (!asked.has(id)) throw new Error(`field ${id} was not asked`);
    const opts = fields.get(id)?.options;
    if (!a.trim() || (opts?.length && !opts.includes(a))) throw new Error(`invalid answer for ${id}`);
  }
  const { unanswered: _u, ...content } = app.content;
  const keyed = Object.fromEntries(Object.entries(answers).map(([id, a]) => [normaliseQuestion(asked.get(id)!), a]));
  const userAnswers = { ...content.userAnswers, ...keyed };
  if (!(await transition(appId, ["needs_input"], "preparing", { content: { ...content, userAnswers }, inputExpiresAt: null }))) {
    throw new Error("application is not waiting for input");
  }
  // Consent and the adapter's own fields (contact, CV) stay with this application: never reused for other employers.
  const auto = new Set(defaults.adapterFor(row.kind)?.autoFilledIds(spec) ?? []);
  for (const [id, answer] of Object.entries(answers)) {
    const f = fields.get(id);
    if (auto.has(id) || (f && isConsentField(f))) continue;
    const questionKey = normaliseQuestion(asked.get(id)!);
    await db()
      .insert(savedAnswers)
      .values({ userId: app.userId, questionKey, answer })
      .onConflictDoUpdate({ target: [savedAnswers.userId, savedAnswers.questionKey], set: { answer, updatedAt: new Date() } });
  }
}
