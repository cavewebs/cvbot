// Playwright-free (R25): the web app calls answerInput; apply.ts re-exports it for the worker and its tests.
import { and, eq } from "drizzle-orm";
import { applications, companies, db, jobs, savedAnswers, transition } from "@cvbot/db";
import { adapterFor } from "./adapters/index.ts";
import { isConsentField, normaliseQuestion } from "./tailor.ts";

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
  const auto = new Set(adapterFor(row.kind)?.autoFilledIds(spec) ?? []);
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
