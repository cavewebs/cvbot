import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { setTimeout as realSleep } from "node:timers/promises"; // not replaced by fake timers
import { eq } from "drizzle-orm";
import { applications, companies, db, jobs, preferences, profiles, savedAnswers, users, type Application } from "@cvbot/db";
import type { FormField, Profile } from "@cvbot/db/src/types.ts";
import { answerInput, runPrepare, runSubmit, type ApplyDeps } from "../src/apply.ts";
import type { Adapter, SubmitResult } from "../src/adapters/types.ts";
import { MissingAnswer } from "../src/adapters/common.ts";
import { setLlm, type Llm } from "../src/llm.ts";
import { isAllowedApplyUrl } from "../src/feeds/url.ts";
import { closeBrowser, readFile, storeFile } from "../src/render.ts";
import { setSender } from "../src/notify.ts";
import { extractText } from "../src/profile.ts";

afterEach(() => { setLlm(null); setSender(null); vi.useRealTimers(); });
afterAll(closeBrowser);

const profile: Profile = {
  contact: { name: "Jane Doe", email: "j@x.io" },
  summary: "Engineer since 2015.",
  experience: [{ employer: "Acme Corp", title: "Engineer", start: "2015", end: "2023", bullets: ["Built APIs"] }],
  education: [],
  skills: [],
  links: [],
  certifications: [],
};
const FIELDS: FormField[] = [
  { id: "first_name", label: "First Name", type: "text", required: true },
  { id: "resume", label: "Resume", type: "file", required: true },
  { id: "q1", label: "Favourite colour?", type: "text", required: true },
];

/** Fake LLM: tailoring returns a valid CV; every form question goes unanswered. Records prompts. */
function fakeLlm() {
  const prompts: string[] = [];
  setLlm((async (o: { user: unknown }) => {
    prompts.push(String(o.user));
    if (String(o.user).includes("<form_question")) return { answers: [] };
    return { summary: "Engineer since 2015.", experience: [{ index: 0, bullets: ["Built APIs"] }], educationOrder: [] };
  }) as unknown as Llm);
  return prompts;
}

type Fake = Adapter & { filled: { answers: Record<string, string>; cvPath: string }[]; submits: number };
function fakeAdapter(o: { fields?: FormField[]; hash?: () => string; result?: () => SubmitResult; fill?: () => Promise<void> } = {}): Fake {
  const a: Fake = {
    kind: "greenhouse",
    filled: [],
    submits: 0,
    readForm: async () => ({ fields: structuredClone(o.fields ?? FIELDS), hasCoverLetter: false, hash: o.hash?.() ?? "h1" }),
    autoFilledIds: (spec) => spec.fields.filter((f) => ["first_name", "resume"].includes(f.id)).map((f) => f.id),
    fill: async (_p, _s, content, _pr, cvPath) => { a.filled.push({ answers: content.answers, cvPath }); await o.fill?.(); },
    submit: async () => { a.submits++; return o.result?.() ?? { kind: "confirmed" }; },
    state: async () => "form",
  };
  return a;
}

const ATS_URL = "https://boards.greenhouse.io/acme/jobs/1";
const fakePage = (url: () => string = () => ATS_URL) => ({ screenshot: async () => Buffer.from("png"), url }) as never;

function deps(adapter: Adapter | null, o: { closed?: boolean; url?: () => string } = {}) {
  const d = {
    opened: 0,
    challenged: [] as string[],
    adapterFor: () => adapter,
    openPage: async () => {
      d.opened++;
      return { page: fakePage(o.url), response: null, close: async () => {} };
    },
    detectClosed: async () => o.closed ?? false,
    onChallenge: async (id: string) => { d.challenged.push(id); },
    sleep: async () => {},
  };
  return d satisfies Partial<ApplyDeps>;
}

let seq = 0;
async function mkApp(o: { mode?: "auto" | "review"; host?: string; status?: Application["status"]; patch?: Partial<Application> } = {}) {
  const n = ++seq;
  const [u] = await db().insert(users).values({ email: `u${n}@x.io` }).returning();
  await db().insert(preferences).values({ userId: u.id, mode: o.mode ?? "auto" });
  await db().insert(profiles).values({ userId: u.id, data: profile, standingAnswers: { other: {} } });
  const [co] = await db().insert(companies).values({ name: "Acme", atsKind: "greenhouse", boardSlug: `a${n}` }).returning();
  const host = o.host ?? `h${n}.example.test`;
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: "Engineer", url: `https://${host}/jobs/${n}` }).returning();
  const [app] = await db().insert(applications).values({ userId: u.id, jobId: j.id, status: o.status ?? "preparing", ...o.patch }).returning();
  return app;
}
const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];
const saveColour = (userId: string) => db().insert(savedAnswers).values({ userId, questionKey: "favourite colour", answer: "Blue" });

describe("apply state machine", () => {
  it("auto mode goes preparing to queued to submitted", async () => {
    const prompts = fakeLlm();
    const app = await mkApp();
    await saveColour(app.userId);
    const ad = fakeAdapter();
    await runPrepare(app, deps(ad));
    const prepared = await get(app.id);
    expect(prepared).toMatchObject({ status: "queued", claimedAt: null });
    expect(prepared.preparedAt).toBeInstanceOf(Date);
    expect(prepared.cvPdfKey).toBe(`cv/${app.id}-${prepared.preparedAt!.getTime()}.pdf`); // per run: an overlapping prepare can't overwrite it
    expect(prepared.formSpec?.hash).toBe("h1");
    expect(prepared.content?.answers).toEqual({ q1: "Blue" });
    expect(prompts.join()).not.toContain("First Name"); // auto-filled fields never reach the LLM (R17)

    await runSubmit(prepared, deps(ad));
    const done = await get(app.id);
    expect(done).toMatchObject({ status: "submitted", screenshotKey: `screens/${app.id}.png` });
    expect(done.submittedAt).toBeInstanceOf(Date);
    expect(ad.filled[0].answers).toEqual({ q1: "Blue" });
    expect(ad.filled[0].cvPath).toMatch(/\.pdf$/);
  });

  it("review mode stops at ready_for_review", async () => {
    fakeLlm();
    const app = await mkApp({ mode: "review" });
    await saveColour(app.userId);
    await runPrepare(app, deps(fakeAdapter()));
    expect((await get(app.id)).status).toBe("ready_for_review");
  });

  it("missing answer goes to needs_input and answering re-prepares", async () => {
    fakeLlm();
    const app = await mkApp();
    const ad = fakeAdapter();
    const before = Date.now();
    await runPrepare(app, deps(ad));
    const waiting = await get(app.id);
    expect(waiting.status).toBe("needs_input");
    expect(waiting.content?.unanswered).toEqual([{ id: "q1", label: "Favourite colour?" }]);
    const exp = waiting.inputExpiresAt!.getTime() - before;
    expect(exp).toBeGreaterThanOrEqual(3 * 86400_000 - 1000);
    expect(exp).toBeLessThan(3 * 86400_000 + 60_000);

    await expect(answerInput(app.userId, app.id, { first_name: "x" })).rejects.toThrow(/not asked/);
    const other = await mkApp();
    await expect(answerInput(other.userId, app.id, { q1: "Blue" })).rejects.toThrow(/not waiting/); // not their application
    await answerInput(app.userId, app.id, { q1: "Blue" });
    expect((await get(app.id)).status).toBe("preparing");
    const [saved] = await db().select().from(savedAnswers).where(eq(savedAnswers.userId, app.userId));
    expect(saved).toMatchObject({ questionKey: "favourite colour", answer: "Blue" });

    await runPrepare(await get(app.id), deps(ad));
    const ready = await get(app.id);
    expect(ready.status).toBe("queued");
    expect(ready.content?.answers.q1).toBe("Blue");
  });

  it("an unanswered upload field is skipped with needs-upload", async () => {
    fakeLlm();
    const app = await mkApp();
    await saveColour(app.userId);
    const fields = [...FIELDS, { id: "portfolio", label: "Portfolio", type: "file", required: true } as FormField];
    await runPrepare(app, deps(fakeAdapter({ fields })));
    expect(await get(app.id)).toMatchObject({ status: "skipped", reason: "needs-upload" });
  });

  async function queued(o: Parameters<typeof mkApp>[0] = {}) {
    fakeLlm();
    const app = await mkApp(o);
    await saveColour(app.userId);
    await runPrepare(app, deps(fakeAdapter()));
    const q = await get(app.id);
    expect(q.status).toBe("queued");
    return q;
  }

  it("changed form returns to preparing", async () => {
    const app = await queued();
    const ad = fakeAdapter({ hash: () => "h2" });
    await runSubmit(app, deps(ad));
    expect((await get(app.id)).status).toBe("preparing");
    expect(ad.submits).toBe(0);
  });

  it("a reworded question or changed options under the same ids and hash return to preparing, counted as an attempt", async () => {
    const reworded = FIELDS.map((f) => (f.id === "q1" ? { ...f, label: "Do you consent to a background check?" } : f));
    const reoptioned = FIELDS.map((f) => (f.id === "q1" ? { ...f, options: ["Blue", "Red"] } : f));
    for (const fields of [reworded, reoptioned]) {
      const app = await queued();
      const ad = fakeAdapter({ fields }); // same ids, types and required: hash "h1" unchanged
      await runSubmit(app, deps(ad));
      expect(await get(app.id)).toMatchObject({ status: "preparing", attempts: 1 });
      expect([ad.filled.length, ad.submits]).toEqual([0, 0]);
    }
  });

  it("an answer keyed by question text fills no field whose wording appears twice", async () => {
    fakeLlm();
    const app = await mkApp();
    await saveColour(app.userId);
    const specify = (id: string): FormField => ({ id, label: "Please specify", type: "text", required: true });
    await runPrepare(app, deps(fakeAdapter({ fields: [...FIELDS, specify("s1")] })));
    await answerInput(app.userId, app.id, { s1: "Remote" }); // a user answer and a saved answer, both keyed "please specify"
    await runPrepare(await get(app.id), deps(fakeAdapter({ fields: [...FIELDS, specify("s1"), specify("s2")] })));
    const r = await get(app.id);
    expect(r.status).toBe("needs_input");
    expect([r.content?.answers.s1, r.content?.answers.s2]).toEqual([undefined, undefined]);
    expect(r.content?.unanswered?.map((u) => u.id)).toEqual(["s1", "s2"]);
  });

  it("a profile edited while the LLM is preparing makes the next submit prepare again", async () => {
    const app = await mkApp();
    await saveColour(app.userId);
    setLlm((async (o: { user: unknown }) => {
      if (String(o.user).includes("<form_question")) return { answers: [] };
      await realSleep(50);
      await db().update(profiles).set({ data: { ...profile, summary: "Edited." } }).where(eq(profiles.userId, app.userId));
      await realSleep(50);
      return { summary: "Engineer since 2015.", experience: [{ index: 0, bullets: ["Built APIs"] }], educationOrder: [] };
    }) as unknown as Llm);
    await runPrepare(app, deps(fakeAdapter()));
    const q = await get(app.id);
    expect(q.status).toBe("queued");
    const d = deps(fakeAdapter());
    await runSubmit(q, d);
    expect((await get(app.id)).status).toBe("preparing");
    expect(d.opened).toBe(0);
  });

  it("a switch to review mode while the LLM is preparing holds the result for review (R39)", async () => {
    const app = await mkApp();
    await saveColour(app.userId);
    setLlm((async (o: { user: unknown }) => {
      if (String(o.user).includes("<form_question")) return { answers: [] };
      await db().update(preferences).set({ mode: "review" }).where(eq(preferences.userId, app.userId)); // setMode, mid-prepare
      return { summary: "Engineer since 2015.", experience: [{ index: 0, bullets: ["Built APIs"] }], educationOrder: [] };
    }) as unknown as Llm);
    await runPrepare(app, deps(fakeAdapter()));
    expect((await get(app.id)).status).toBe("ready_for_review");
  });

  it("a row that stopped being this run's before the click is not submitted", async () => {
    const app = await queued();
    // The 30-minute sweep (or anything else) moved the row on while the form was being filled.
    const ad = fakeAdapter({ fill: async () => { await db().update(applications).set({ status: "failed", reason: "unconfirmed" }).where(eq(applications.id, app.id)); } });
    await runSubmit(app, deps(ad));
    expect(ad.submits).toBe(0);
    expect(await get(app.id)).toMatchObject({ status: "failed", reason: "unconfirmed", attempts: 0 });
  });

  it("a row still running but touched by someone else before the click goes back to queued, nothing clicked", async () => {
    const app = await queued();
    const ad = fakeAdapter({ fill: async () => { await db().update(applications).set({ updatedAt: new Date(Date.now() + 60_000) }).where(eq(applications.id, app.id)); } });
    await runSubmit(app, deps(ad));
    expect(ad.submits).toBe(0);
    expect(await get(app.id)).toMatchObject({ status: "queued", attempts: 0 });
  });

  it("a re-prepare deletes the previous run's CV PDF", async () => {
    const q = await queued();
    const old = q.cvPdfKey!;
    expect((await readFile(old)).subarray(0, 4).toString()).toBe("%PDF");
    await db().update(applications).set({ status: "preparing" }).where(eq(applications.id, q.id));
    await runPrepare(await get(q.id), deps(fakeAdapter()));
    const again = await get(q.id);
    expect(again.status).toBe("queued");
    expect(again.cvPdfKey).not.toBe(old);
    expect((await readFile(again.cvPdfKey!)).subarray(0, 4).toString()).toBe("%PDF");
    await expect(readFile(old)).rejects.toThrow();
  });

  it("challenge sets needs_tap with token and 24h expiry", async () => {
    const app = await queued();
    const d = deps(fakeAdapter({ result: () => ({ kind: "challenge" }) }));
    const before = Date.now();
    await runSubmit(app, d);
    const r = await get(app.id);
    expect(r.status).toBe("needs_tap");
    expect(r.tapToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const exp = r.tapExpiresAt!.getTime() - before;
    expect(exp).toBeGreaterThanOrEqual(86400_000 - 1000);
    expect(exp).toBeLessThan(86400_000 + 60_000);
    expect(d.challenged).toEqual([app.id]);
  });

  it("default onChallenge mails the tap link, and a mail failure leaves needs_tap alone (R2)", async () => {
    process.env.PUBLIC_URL = "https://app.example.test";
    const mails: { subject: string; text: string }[] = [];
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const fail of [false, true]) {
      setSender(async (m) => { if (fail) throw new Error("resend down"); mails.push(m); });
      const app = await queued();
      const { onChallenge: _own, ...d } = deps(fakeAdapter({ result: () => ({ kind: "challenge" }) }));
      await runSubmit(app, d);
      const r = await get(app.id);
      expect(r.status).toBe("needs_tap");
      if (!fail) expect(mails[0].text).toContain(`https://app.example.test/tap/${r.tapToken}`);
    }
    expect(mails).toHaveLength(1);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it("error retries twice then skipped", async () => {
    const app = await queued();
    const d = deps(fakeAdapter({ result: () => ({ kind: "error", message: "boom" }) }));
    for (const attempts of [1, 2]) {
      await runSubmit(await get(app.id), d);
      expect(await get(app.id)).toMatchObject({ status: "queued", attempts });
    }
    await runSubmit(await get(app.id), d);
    expect(await get(app.id)).toMatchObject({ status: "skipped", attempts: 3, reason: "error: boom" });
  });

  it("a crash inside a step does not leave the row running", async () => {
    const app = await queued();
    await runSubmit(app, deps(fakeAdapter({ fill: async () => { throw new Error("page crashed"); } })));
    expect(await get(app.id)).toMatchObject({ status: "queued", attempts: 1 });
  });

  it("unconfirmed is failed and never retried", async () => {
    const app = await queued();
    await runSubmit(app, deps(fakeAdapter({ result: () => ({ kind: "unconfirmed" }) })));
    expect(await get(app.id)).toMatchObject({ status: "failed", reason: "unconfirmed", attempts: 0 });
  });

  it("a missing answer at fill time goes to needs_input", async () => {
    const app = await queued();
    await runSubmit(app, deps(fakeAdapter({ fill: async () => { throw new MissingAnswer(["first_name"]); } })));
    const r = await get(app.id);
    expect(r.status).toBe("needs_input");
    expect(r.content?.unanswered).toEqual([{ id: "first_name", label: "First Name" }]);
    await answerInput(app.userId, app.id, { first_name: "Janet" });
    await runPrepare(await get(app.id), deps(fakeAdapter()));
    expect((await get(app.id)).content?.answers.first_name).toBe("Janet"); // the user's answer outlives re-preparation
    expect((await db().select().from(savedAnswers).where(eq(savedAnswers.userId, app.userId))).map((x) => x.questionKey)).toEqual(["favourite colour"]); // auto-filled first name: not saved for reuse
  });

  it("a required letter field with no letter is asked at prepare, and the user's text is submitted", async () => {
    fakeLlm(); // tailoring returns no letter
    const app = await mkApp();
    await saveColour(app.userId);
    const letter: FormField = { id: "cover_letter_text", label: "Cover Letter", type: "textarea", required: true };
    const ad = fakeAdapter({ fields: [...FIELDS, letter] });
    ad.autoFilledIds = (spec) => spec.fields.filter((f) => ["first_name", "resume", letter.id].includes(f.id)).map((f) => f.id);
    ad.coverLetterId = () => letter.id;
    await runPrepare(app, deps(ad));
    const waiting = await get(app.id);
    expect(waiting.status).toBe("needs_input");
    expect(waiting.content?.unanswered).toEqual([{ id: letter.id, label: "Cover Letter" }]);
    expect(ad.filled).toEqual([]); // asked before any submit

    await answerInput(app.userId, app.id, { [letter.id]: "My own letter." });
    await runPrepare(await get(app.id), deps(ad));
    const prepared = await get(app.id);
    expect(prepared.status).toBe("queued"); // not asked again
    expect(prepared.content?.answers[letter.id]).toBe("My own letter.");
    expect((await db().select().from(savedAnswers).where(eq(savedAnswers.userId, app.userId))).map((x) => x.questionKey)).toEqual(["favourite colour"]); // a letter is not reused

    await runSubmit(prepared, deps(ad));
    expect((await get(app.id)).status).toBe("submitted");
    expect(ad.filled[0].answers[letter.id]).toBe("My own letter.");
  });

  it("a consent answer is not reused when the question changes under the same id, nor saved", async () => {
    fakeLlm();
    const app = await mkApp();
    await saveColour(app.userId);
    const consent = (label: string): FormField => ({ id: "question_9", label, type: "checkbox", options: ["I agree"], required: true });
    const v1 = [...FIELDS, consent("I consent to the privacy notice")];
    await runPrepare(app, deps(fakeAdapter({ fields: v1 })));
    expect((await get(app.id)).content?.unanswered).toEqual([{ id: "question_9", label: "I consent to the privacy notice" }]);
    await answerInput(app.userId, app.id, { question_9: "I agree" });
    expect((await db().select().from(savedAnswers).where(eq(savedAnswers.userId, app.userId))).map((x) => x.questionKey)).toEqual(["favourite colour"]);

    const v2 = [...FIELDS, consent("I consent to my data being sold to partners")];
    await runPrepare(await get(app.id), deps(fakeAdapter({ fields: v2 })));
    const r = await get(app.id);
    expect(r.status).toBe("needs_input");
    expect(r.content?.answers.question_9).toBeUndefined();
    expect(r.content?.unanswered).toEqual([{ id: "question_9", label: "I consent to my data being sold to partners" }]);

    await db().update(applications).set({ status: "preparing" }).where(eq(applications.id, app.id));
    await runPrepare(await get(app.id), deps(fakeAdapter({ fields: v1 }))); // original wording again: the answer applies
    expect((await get(app.id)).content?.answers.question_9).toBe("I agree");
  });

  it("an answer no longer among the options is not used", async () => {
    fakeLlm();
    const app = await mkApp();
    const pick = (options: string[]): FormField[] => [FIELDS[0], FIELDS[1], { id: "q1", label: "Favourite colour?", type: "select", options, required: true }];
    await runPrepare(app, deps(fakeAdapter({ fields: pick(["Blue", "Red"]) })));
    await answerInput(app.userId, app.id, { q1: "Blue" });
    await db().delete(savedAnswers); // only the per-application answer is left
    await runPrepare(await get(app.id), deps(fakeAdapter({ fields: pick(["Green", "Red"]) })));
    expect(await get(app.id)).toMatchObject({ status: "needs_input" });
  });

  it("a closed job is skipped before any browser session", async () => {
    fakeLlm();
    const prep = await mkApp();
    await db().update(jobs).set({ closedAt: new Date() }).where(eq(jobs.id, prep.jobId));
    const d1 = deps(fakeAdapter());
    await runPrepare(prep, d1);
    expect(await get(prep.id)).toMatchObject({ status: "skipped", reason: "closed" });
    const q = await queued();
    await db().update(jobs).set({ closedAt: new Date() }).where(eq(jobs.id, q.jobId));
    const d2 = deps(fakeAdapter());
    await runSubmit(q, d2);
    expect(await get(q.id)).toMatchObject({ status: "skipped", reason: "closed" });
    expect(d1.opened + d2.opened).toBe(0);
  });

  it("submit throwing (the click may have happened) is failed/unconfirmed, never re-queued", async () => {
    const app = await queued();
    const ad = fakeAdapter();
    ad.submit = async () => { throw new Error("navigation timeout"); };
    await runSubmit(app, deps(ad));
    expect(await get(app.id)).toMatchObject({ status: "failed", reason: "unconfirmed", attempts: 0 });
  });

  it("a page that landed off the ATS (redirect) is skipped bad-url, with no fill and no click", async () => {
    const off = () => "https://careers.acme.example/talent-community";
    fakeLlm();
    const prep = await mkApp();
    const a1 = fakeAdapter();
    let reads = 0;
    const read = a1.readForm;
    a1.readForm = (p) => (reads++, read(p));
    await runPrepare(prep, deps(a1, { url: off }));
    expect(await get(prep.id)).toMatchObject({ status: "skipped", reason: "bad-url" });
    expect(reads).toBe(0);

    const q = await queued();
    const a2 = fakeAdapter();
    await runSubmit(q, deps(a2, { url: off }));
    expect(await get(q.id)).toMatchObject({ status: "skipped", reason: "bad-url" });
    expect([a2.filled.length, a2.submits]).toEqual([0, 0]);
  });

  it("a page that moves off the ATS between fill and submit is skipped bad-url, with no click", async () => {
    const q = await queued();
    let url = ATS_URL;
    const ad = fakeAdapter({ fill: async () => { url = "https://evil.example/collect"; } }); // a page script navigates away
    await runSubmit(q, deps(ad, { url: () => url }));
    expect(await get(q.id)).toMatchObject({ status: "skipped", reason: "bad-url", attempts: 0 });
    expect(ad.filled).toHaveLength(1);
    expect(ad.submits).toBe(0);
  });

  it("the apply URL guard only allows https ATS hosts", () => {
    for (const ok of ["https://job-boards.greenhouse.io/acme/jobs/1", "https://boards.greenhouse.io/a/jobs/2", "https://jobs.lever.co/a/b", "https://jobs.ashbyhq.com/a/b"])
      expect(isAllowedApplyUrl(ok)).toBe(true);
    for (const bad of ["http://boards.greenhouse.io/a/jobs/1", "https://evil.example/a", "https://boards.greenhouse.io.evil.example/a", "https://u:p@jobs.lever.co/a/b", "file:///etc/passwd", "javascript:alert(1)", "not a url"])
      expect(isAllowedApplyUrl(bad)).toBe(false);
  });

  it("closed posting is skipped", async () => {
    const app = await queued();
    const ad = fakeAdapter();
    await runSubmit(app, deps(ad, { closed: true }));
    expect(await get(app.id)).toMatchObject({ status: "skipped", reason: "closed" });
    expect(ad.submits).toBe(0);
  });

  it("a CV edited at review (no PDF key) is rendered from the edited text before submitting", async () => {
    const q = await queued();
    const cvText = q.content!.cvText.replace("Built APIs", "Built fast APIs");
    await db().update(applications).set({ cvPdfKey: null, content: { ...q.content!, cvText } }).where(eq(applications.id, q.id));
    const ad = fakeAdapter();
    await runSubmit(await get(q.id), deps(ad));
    const done = await get(q.id);
    expect(done.status).toBe("submitted");
    expect(done.cvPdfKey).toMatch(new RegExp(`^cv/${q.id}-\\d+\\.pdf$`));
    const pdf = await readFile(done.cvPdfKey!);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect((await extractText(pdf, "application/pdf")).replace(/\s+/g, " ")).toContain("Built fast APIs");
  });

  it("stale preparation is redone", async () => {
    const app = await queued();
    await db().update(profiles).set({ updatedAt: new Date(Date.now() + 60_000) }).where(eq(profiles.userId, app.userId));
    const d = deps(fakeAdapter());
    await runSubmit(app, d);
    expect((await get(app.id)).status).toBe("preparing");
    expect(d.opened).toBe(0);
  });

  it("dry-run never ends submitted", async () => {
    const app = await queued();
    await runSubmit(app, deps(fakeAdapter({ result: () => ({ kind: "dry_run" }) })));
    const r = await get(app.id);
    expect(r).toMatchObject({ status: "skipped", reason: "dry-run", screenshotKey: `screens/${app.id}.png`, submittedAt: null });
  });

  it("unsupported ATS is skipped", async () => {
    const app = await mkApp();
    await runPrepare(app, deps(null));
    expect(await get(app.id)).toMatchObject({ status: "skipped", reason: "unsupported-ats" });
  });

  it("same host is not run concurrently", async () => {
    await storeFile("cv/host-test.pdf", Buffer.from("%PDF"), "application/pdf");
    const patch = { formSpec: { fields: FIELDS, hasCoverLetter: false, hash: "h1" }, content: { cvText: "cv", answers: {} }, cvPdfKey: "cv/host-test.pdf", preparedAt: new Date(Date.now() + 60_000) };
    const a = await mkApp({ host: "same.example.test", status: "queued", patch });
    const b = await mkApp({ host: "same.example.test", status: "queued", patch });
    const c = await mkApp({ host: "same.example.test", status: "queued", patch });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] }); // real I/O for the db
    const log: string[] = [];
    // The first session outlasts the gap, so only the lock keeps the second out; the second is instant, so only the gap delays the third.
    let fills = 0;
    const ad = fakeAdapter({ fill: () => (fills++ ? Promise.resolve() : new Promise((r) => setTimeout(r, 30_000))) });
    const d = {
      adapterFor: () => ad,
      openPage: async () => {
        log.push(`open ${Date.now()}`);
        return { page: fakePage(), response: null, close: async () => { log.push(`close ${Date.now()}`); } };
      },
      detectClosed: async () => false,
    } satisfies Partial<ApplyDeps>;
    const t0 = Date.now();
    let done = false;
    const all = Promise.all([runSubmit(a, d), runSubmit(b, d), runSubmit(c, d)]).finally(() => { done = true; });
    // Let real db I/O settle, then jump to the next fake timer, so fake time only moves while the code waits on a timer.
    while (!done) {
      await realSleep(25);
      await vi.advanceTimersToNextTimerAsync();
    }
    await all;
    const ev = log.map((l) => { const [k, t] = l.split(" "); return [k, Number(t) - t0] as const; });
    expect(ev.map(([k]) => k)).toEqual(["open", "close", "open", "close", "open", "close"]); // never two sessions at once
    expect(ev[2][1] - ev[0][1]).toBeGreaterThanOrEqual(20_000); // 20 s between session starts
    expect(ev[4][1] - ev[2][1]).toBeGreaterThanOrEqual(20_000);
    for (const x of [a, b, c]) expect((await get(x.id)).status).toBe("submitted");
  });
});
