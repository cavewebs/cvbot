"use server";
// Every action takes the user from the session and scopes every read and write by it; none accepts a user id (R27).
// Another user's application behaves exactly like a missing one.
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { applications, db, preferences, profiles, startApplication, transition } from "@cvbot/db";
import { AppContent, Profile, StandingAnswers } from "@cvbot/db/src/types.ts";
import { checkCvEdits } from "./cv.ts";
import { UserError } from "./errors.ts";
import { requireUserId } from "./session.ts";
import { addJobFromUrl, answerInput, extractProfile, parseJobUrl, UnreadableCv } from "./worker.ts";

export type Result<T = object> = ({ ok?: true } & T) | { error: string };

const UNREADABLE = "We couldn't read text from this file. Try a PDF exported from Word or Google Docs, not a scan.";
const REPREPARE = "Re-preparing with your updated profile.";
const NOT_FOUND = "Application not found.";
const CHANGED = "This application changed since you opened it. Reload to see the latest.";

const Uuid = z.uuid();

/** The user's own application, or a not-found error (the same for a missing id and someone else's). */
async function ownApplication(userId: string, id: string) {
  if (!Uuid.safeParse(id).success) throw new UserError(NOT_FOUND);
  const [app] = await db().select().from(applications).where(and(eq(applications.id, id), eq(applications.userId, userId)));
  if (!app) throw new UserError(NOT_FOUND);
  return app;
}

export async function uploadCv(form: FormData): Promise<Result> {
  const userId = await requireUserId();
  const file = form.get("cv");
  if (!(file instanceof File) || !file.size) return { error: "Choose a PDF or Word (.docx) file." };
  let data: Profile;
  try {
    // The file stays in memory only for extraction; it is never stored.
    data = await extractProfile(Buffer.from(await file.arrayBuffer()), file.type);
  } catch (e) {
    if (e instanceof UnreadableCv) return { error: UNREADABLE };
    throw e;
  }
  await db()
    .insert(profiles)
    .values({ userId, data })
    .onConflictDoUpdate({ target: profiles.userId, set: { data, updatedAt: sql`now()` } });
  return { ok: true };
}

export async function saveProfile(p: Profile): Promise<void> {
  const userId = await requireUserId();
  const data = Profile.parse(p);
  await db()
    .insert(profiles)
    .values({ userId, data })
    .onConflictDoUpdate({ target: profiles.userId, set: { data, updatedAt: sql`now()` } });
}

const Prefs = z.object({
  keywords: z.array(z.string().trim().min(1).max(100)).max(50),
  locations: z.array(z.string().trim().min(1).max(100)).max(50),
  remoteOk: z.boolean(),
  seniority: z.string().trim().max(50).nullable(),
  excludedCompanies: z.array(z.string().trim().min(1).max(100)).max(200),
});
export type Prefs = z.infer<typeof Prefs>;

export async function savePreferences(p: Prefs): Promise<void> {
  const userId = await requireUserId();
  const v = Prefs.parse(p);
  await db().insert(preferences).values({ userId, ...v }).onConflictDoUpdate({ target: preferences.userId, set: v });
}

export async function saveStandingAnswers(a: StandingAnswers): Promise<void> {
  const userId = await requireUserId();
  const standingAnswers = StandingAnswers.parse(a);
  const [p] = await db()
    .update(profiles)
    .set({ standingAnswers, updatedAt: sql`now()` }) // the database's clock, as preparedAt is read (worker apply.ts)
    .where(eq(profiles.userId, userId))
    .returning({ userId: profiles.userId });
  if (!p) throw new UserError("Upload your CV first.");
}

export async function setMode(mode: "auto" | "review", cap: number, minScore: number, consent: boolean): Promise<void> {
  const userId = await requireUserId();
  const v = z
    .object({ mode: z.enum(["auto", "review"]), dailyCap: z.number().int().min(1).max(50), minScore: z.number().int().min(0).max(100) })
    .parse({ mode, dailyCap: cap, minScore });
  if (v.mode === "auto" && consent !== true) throw new UserError("Auto-apply needs your consent: tick the box to agree, or choose to review each application.");
  // Review mode changes nothing else: an earlier consent stays on record.
  const set = v.mode === "auto" ? { ...v, autoConsentAt: new Date() } : v;
  await db().insert(preferences).values({ userId, ...set }).onConflictDoUpdate({ target: preferences.userId, set });
  // R39: nothing auto-queued goes out after the switch; it waits for this user's approval. The worker claims only
  // `queued` rows with a conditional transition, so a row taken here is never also submitted.
  if (v.mode === "review") {
    await db()
      .update(applications)
      .set({ status: "ready_for_review", claimedAt: null })
      .where(and(eq(applications.userId, userId), eq(applications.status, "queued")));
  }
}

export async function addJobLink(url: string): Promise<Result<{ jobId: string }>> {
  await requireUserId();
  if (typeof url !== "string" || !parseJobUrl(url.trim()))
    return { error: "Paste a job link from Greenhouse, Lever or Ashby (boards.greenhouse.io, jobs.lever.co, jobs.ashbyhq.com)." };
  // addJobFromUrl stores the application form URL (Lever …/apply, Ashby …/application), not the posting page.
  const r = await addJobFromUrl(url.trim());
  if ("error" in r) return { error: "We couldn't find that job on the company's board. It may have closed." };
  return { jobId: r.jobId };
}

export async function prepareApplication(jobId: string): Promise<Result<{ id: string }>> {
  const userId = await requireUserId();
  if (!Uuid.safeParse(jobId).success) return { error: "Job not found." };
  const id = await startApplication(userId, jobId, "user");
  if (!id) return { error: "Couldn't start this one: it may be closed, already started, or today's cap is reached." };
  return { id };
}

/**
 * R26: ready_for_review only; the user's edits to summary, bullets, letter and answers are kept in their own words.
 * `preparedAt` is the one the review form was opened with (ISO): edits from a stale tab never land on newer content.
 */
export async function approveApplication(id: string, preparedAt: string, edited: AppContent): Promise<{ status: "queued" | "preparing"; message?: string }> {
  const userId = await requireUserId();
  const app = await ownApplication(userId, id);
  const e = AppContent.parse(edited);
  if (app.status !== "ready_for_review" || !app.content) throw new UserError("This application is not waiting for review.");
  if (app.preparedAt?.toISOString() !== preparedAt) throw new UserError(CHANGED);
  const [p] = await db().select({ updatedAt: profiles.updatedAt }).from(profiles).where(eq(profiles.userId, userId));
  if (!p || !app.preparedAt || p.updatedAt > app.preparedAt) {
    if (!(await transition(app.id, ["ready_for_review"], "preparing"))) throw new UserError("This application is not waiting for review.");
    return { status: "preparing", message: REPREPARE };
  }
  const old = app.content;
  checkCvEdits(old.cvText, e.cvText);
  const fields = new Map((app.formSpec?.fields ?? []).map((f) => [f.id, f]));
  const answers: Record<string, string> = {};
  for (const [fid, prev] of Object.entries(old.answers)) {
    const a = (e.answers[fid] ?? prev).trim();
    const opts = fields.get(fid)?.options;
    if (a && opts?.length && !opts.includes(a)) throw new UserError(`"${a}" is not one of the options for "${fields.get(fid)!.label}".`);
    answers[fid] = a;
  }
  const coverLetter = old.coverLetter === undefined ? undefined : e.coverLetter?.trim() || undefined;
  const content: AppContent = { ...old, cvText: e.cvText, coverLetter, answers };
  // An edited CV has no PDF yet: the worker renders it before submitting (the web never loads Playwright, R25).
  const patch = e.cvText === old.cvText ? { content } : { content, cvPdfKey: null };
  if (!(await transition(app.id, ["ready_for_review"], "queued", patch))) throw new UserError("This application is not waiting for review.");
  return { status: "queued" };
}

export async function submitAnswers(id: string, answers: Record<string, string>): Promise<void> {
  const userId = await requireUserId();
  await ownApplication(userId, id);
  try {
    await answerInput(userId, id, z.record(z.string(), z.string()).parse(answers));
  } catch (e) {
    if (e instanceof z.ZodError) throw e;
    throw new UserError(`Those answers couldn't be saved: ${(e as Error).message}.`);
  }
}

export async function setManualStatus(id: string, label: "interview" | "offer" | "rejected"): Promise<void> {
  const userId = await requireUserId();
  const outcome = z.enum(["interview", "offer", "rejected"]).parse(label);
  await ownApplication(userId, id);
  await db().update(applications).set({ outcome }).where(and(eq(applications.id, id), eq(applications.userId, userId)));
}
