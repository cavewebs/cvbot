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
import { detectClosed, formChanged, MissingAnswer } from "./adapters/common.ts";
import { adapterFor } from "./adapters/index.ts";
import type { Adapter, AtsKind } from "./adapters/types.ts";
import { isAllowedApplyUrl } from "./feeds/url.ts";
import { normaliseQuestion, prepareContent } from "./tailor.ts";
import { sendTapNow } from "./notify.ts";
import { readFile, renderCvPdf, storeFile } from "./render.ts";
import { deleteFile } from "./storage.ts";

export { answerInput } from "./answers.ts";

const DAY = 86_400_000;
export const MAX_ATTEMPTS = 2; // retries after a failure; then skipped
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
export const getApplyBrowser = () =>
  // The WebRTC flag keeps the live view's UDP inside its egress proxy (Task 15, R35).
  (applyBrowser ??= chromium.launch({ headless: false, chromiumSandbox: process.env.CHROMIUM_SANDBOX === "1", args: ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"] }).then(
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
  // R2: a failed mail must not change the application; the digest still lists the tap.
  onChallenge: (id) => sendTapNow(id).catch((e) => console.error(`tap mail for ${id} failed`, e)),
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

/**
 * The job, its ATS and the user's profile for an application (also the live view's), and the database's clock
 * as the profile was read: profiles.updated_at uses the same clock, so a later edit is always newer than this.
 */
export async function load(app: Application) {
  const [row] = await db()
    .select({ job: jobs, kind: companies.atsKind, profile: profiles, dbNow: sql`now()`.mapWith(applications.preparedAt) })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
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
    // Only for a wording that appears once on the form: "Please specify" under two questions is two different answers.
    const userAnswers = app.content?.userAnswers ?? {};
    const wordings = spec.fields.map((f) => normaliseQuestion(f.label));
    for (const f of spec.fields) {
      const q = normaliseQuestion(f.label);
      const a = userAnswers[q];
      if (a && wordings.indexOf(q) === wordings.lastIndexOf(q) && f.type !== "file" && (!f.options?.length || f.options.includes(a))) content.answers[f.id] = a;
    }
    const left = unanswered.filter((f) => !content.answers[f.id]);
    // A required letter field with no letter (tailoring dropped it) and no user text: ask now, not after a submit-time load.
    const letter = spec.fields.find((f) => f.id === adapter.coverLetterId?.(spec));
    if (letter?.required && !content.coverLetter && !content.answers[letter.id]) left.push(letter);
    const stored: AppContent = { ...content, ...(Object.keys(userAnswers).length && { userAnswers }) };
    const preparedAt = r.dbNow; // before the LLM calls: a profile edit during them makes this preparation stale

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
    const key = `cv/${app.id}-${preparedAt.getTime()}.pdf`; // per run: an overlapping prepare never overwrites this one's PDF
    await storeFile(key, await renderCvPdf(p.data, content.cvText), "application/pdf");
    // The mode is read in the same statement, not from the load before the LLM calls: a switch to review meanwhile
    // (R39, whose own sweep may already have run) still holds this one for approval.
    const review = sql`exists (select 1 from ${preferences} where ${preferences.userId} = ${app.userId}::uuid and ${preferences.mode} = 'review')`;
    const updated = await db()
      .update(applications)
      .set({
        status: sql`(case when ${review} then 'ready_for_review' else 'queued' end)::application_status`,
        formSpec: spec,
        content: stored,
        cvPdfKey: key,
        preparedAt,
        reason: null,
        claimedAt: null,
      })
      .where(and(eq(applications.id, app.id), eq(applications.status, "preparing")))
      .returning({ id: applications.id });
    // The row now points at this run's PDF: the previous one is no longer reachable (best effort, never fails the run).
    if (updated.length && app.cvPdfKey && app.cvPdfKey !== key) {
      await deleteFile(app.cvPdfKey).catch((e) => console.error(`runPrepare ${app.id}: deleting ${app.cvPdfKey}`, e));
    }
  } catch (e) {
    console.error(`runPrepare ${app.id}`, e);
    if (e instanceof BadUrl) return void (await skip("bad-url"));
    await retryOrSkip(app, "preparing", "preparing", (e as Error).message);
  }
}

/** Stores a full-page screenshot as screens/<id>.png; null (logged) if it fails. */
export async function screenshot(appId: string, page: Page): Promise<string | null> {
  const key = `screens/${appId}.png`;
  try {
    await storeFile(key, await page.screenshot({ fullPage: true }), "image/png");
    return key;
  } catch (e) {
    console.error(`screenshot ${appId}`, e);
    return null;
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
  if (!r.profile || !app.preparedAt || !app.formSpec || !app.content || r.profile.updatedAt > app.preparedAt) {
    return void (await transition(app.id, ["queued"], "preparing"));
  }
  // R16: claim the row as running before opening anything; a worker whose lease lapsed loses here.
  if (!(await transition(app.id, ["queued"], "running"))) return;
  const out = (to: ApplicationStatus, patch: Parameters<typeof transition>[3] = {}) => transition(app.id, ["running"], to, patch);
  const shot = (page: Page) => screenshot(app.id, page);
  const content = app.content;
  const prepared: FormSpec = app.formSpec;
  let clicked = false;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), "cvbot-"));
    const cvPath = join(dir, "cv.pdf");
    // No key: the user edited the CV at review (web can't render, R25), so render their text now.
    let cvKey = app.cvPdfKey;
    if (!cvKey) {
      cvKey = `cv/${app.id}-${d.now()}.pdf`;
      await storeFile(cvKey, await renderCvPdf(r.profile.data, content.cvText), "application/pdf");
      await db().update(applications).set({ cvPdfKey: cvKey }).where(eq(applications.id, app.id));
    }
    await writeFile(cvPath, await readFile(cvKey));
    // This run's mark on the row: any later change (the 30-minute sweep, say) means the row is no longer ours to send.
    const row = async () => (await db().select({ status: applications.status, at: applications.updatedAt }).from(applications).where(eq(applications.id, app.id)))[0];
    const mine = await row();
    await withSession(d, r.job.url, async ({ page, response }) => {
      if (await d.detectClosed(page, response)) return void (await out("skipped", { reason: "closed" }));
      assertOnAts(page);
      const spec = await adapter.readForm(page);
      if (formChanged(prepared, spec)) {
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
      const now = await row();
      if (now?.status !== "running" || now.at.getTime() !== mine?.at.getTime()) {
        console.error(`runSubmit ${app.id}: the row moved on (${now?.status}) before the click; not submitting`);
        // Still running but touched by someone else: nothing was clicked, so it goes back to the queue, not to the sweep.
        if (now?.status === "running") await out("queued");
        return;
      }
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
