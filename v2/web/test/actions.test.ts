import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applications, companies, db, jobs, preferences, profiles, savedAnswers, users, type Application } from "@cvbot/db";
import type { AppContent, FormSpec, Profile } from "@cvbot/db/src/types.ts";
import { setLlm, type Llm } from "@cvbot/worker/src/llm.ts";
import { storeFile } from "@cvbot/worker/src/storage.ts";

// R27: actions take the user from the session only; tests choose whose session it is.
const session = vi.hoisted(() => ({ userId: "" }));
vi.mock("../lib/session.ts", () => ({ requireUserId: async () => session.userId, sessionUserId: async () => session.userId || null }));

const actions = await import("../lib/actions.ts");
const { GET: fileRoute } = await import("../app/files/[id]/[kind]/route.ts");

afterEach(() => { setLlm(null); vi.unstubAllGlobals(); });

const fixture = (f: string) => readFileSync(`${import.meta.dirname}/../../worker/test/fixtures/${f}`);
const profile: Profile = {
  contact: { name: "Jane Doe", email: "jane@x.io" },
  summary: "Engineer since 2015.",
  experience: [{ employer: "Acme Corp", title: "Engineer", start: "2015", end: "2023", bullets: ["Built APIs", "Ran on-call"] }],
  education: [],
  skills: [],
  links: [],
  certifications: ["AWS Certified"],
};
const CV = "Engineer since 2015, tailored.\n\nEXPERIENCE\nEngineer | Acme Corp | 2015 - 2023\n- Built fast APIs\n- Ran on-call\n\nCERTIFICATIONS\n- AWS Certified";
const SPEC: FormSpec = {
  fields: [
    { id: "q1", label: "Favourite colour?", type: "text", required: true },
    { id: "q2", label: "Relocate?", type: "select", options: ["Yes", "No"], required: true },
  ],
  hasCoverLetter: true,
  hash: "h1",
};
const CONTENT: AppContent = { cvText: CV, coverLetter: "Dear Acme, hello.", answers: { q1: "Blue", q2: "No" } };

let seq = 0;
async function mkUser() {
  const [u] = await db().insert(users).values({ email: `u${++seq}@x.io` }).returning();
  await db().insert(profiles).values({ userId: u.id, data: profile, updatedAt: new Date(Date.now() - 60_000) });
  await db().insert(preferences).values({ userId: u.id, mode: "review" });
  return u.id;
}
async function mkJob() {
  const n = ++seq;
  const [co] = await db().insert(companies).values({ name: "Acme", atsKind: "greenhouse", boardSlug: `a${n}` }).returning();
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: "Engineer", url: `https://boards.greenhouse.io/a${n}/jobs/${n}` }).returning();
  return j.id;
}
async function mkApp(userId: string, status: Application["status"] = "ready_for_review", patch: Partial<Application> = {}) {
  const [a] = await db()
    .insert(applications)
    .values({ userId, jobId: await mkJob(), status, formSpec: SPEC, content: CONTENT, cvPdfKey: "cv/x.pdf", preparedAt: new Date(), ...patch })
    .returning();
  return a;
}
const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];
/** The preparedAt the review form carries (a hidden field, serialised exactly). */
const opened = async (id: string) => (await get(id)).preparedAt!.toISOString();
const as = (userId: string) => { session.userId = userId; };

describe("setMode", () => {
  it("auto mode requires consent === true", async () => {
    as(await mkUser());
    await expect(actions.setMode("auto", 10, 75, false)).rejects.toThrow(/consent/i);
    await expect(actions.setMode("auto", 10, 75, "yes" as unknown as boolean)).rejects.toThrow(/consent/i);
    const [p] = await db().select().from(preferences).where(eq(preferences.userId, session.userId));
    expect(p).toMatchObject({ mode: "review", autoConsentAt: null });
  });

  it("records auto_consent_at with consent, and switching to review keeps everything else", async () => {
    as(await mkUser());
    await actions.setMode("auto", 5, 80, true);
    const [p] = await db().select().from(preferences).where(eq(preferences.userId, session.userId));
    expect(p).toMatchObject({ mode: "auto", dailyCap: 5, minScore: 80 });
    expect(p.autoConsentAt).toBeInstanceOf(Date);
    await actions.setMode("review", 5, 80, false);
    const [q] = await db().select().from(preferences).where(eq(preferences.userId, session.userId));
    expect(q).toMatchObject({ mode: "review", autoConsentAt: p.autoConsentAt });
  });

  it("switching to review holds this user's queued applications for approval (R39)", async () => {
    const u = await mkUser();
    as(u);
    await actions.setMode("auto", 10, 75, true);
    const q = await mkApp(u, "queued");
    const run = await mkApp(u, "running");
    const theirs = await mkApp(await mkUser(), "queued");
    await actions.setMode("review", 10, 75, false);
    expect(await get(q.id)).toMatchObject({ status: "ready_for_review", claimedAt: null });
    expect((await get(run.id)).status).toBe("running");
    expect((await get(theirs.id)).status).toBe("queued");
  });

  it("rejects an out-of-range cap or score", async () => {
    as(await mkUser());
    await expect(actions.setMode("review", 0, 75, false)).rejects.toThrow();
    await expect(actions.setMode("review", 10, 101, false)).rejects.toThrow();
  });
});

describe("approveApplication", () => {
  it("is allowed only from ready_for_review", async () => {
    const u = await mkUser();
    as(u);
    for (const status of ["preparing", "needs_input", "queued", "submitted"] as const) {
      const a = await mkApp(u, status);
      await expect(actions.approveApplication(a.id, await opened(a.id), CONTENT)).rejects.toThrow(/not waiting for review/i);
      expect((await get(a.id)).status).toBe(status);
    }
  });

  it("queues the user's edits to the summary, bullets, letter and answers", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u);
    const edited: AppContent = {
      cvText: CV.replace("Built fast APIs", "Built very fast APIs").replace("tailored.", "my words."),
      coverLetter: "Dear Acme, my own letter.",
      answers: { q1: "Green", q2: "Yes", injected: "x" },
    };
    expect(await actions.approveApplication(a.id, await opened(a.id), edited)).toEqual({ status: "queued" });
    const r = await get(a.id);
    expect(r.status).toBe("queued");
    expect(r.content).toMatchObject({ cvText: edited.cvText, coverLetter: "Dear Acme, my own letter.", answers: { q1: "Green", q2: "Yes" } });
    expect(r.content?.answers).not.toHaveProperty("injected");
    expect(r.cvPdfKey).toBeNull(); // the worker re-renders the edited CV before submitting
  });

  it("keeps the rendered PDF when the CV text is unchanged", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u);
    await actions.approveApplication(a.id, await opened(a.id), { ...CONTENT, coverLetter: "New letter." });
    expect((await get(a.id)).cvPdfKey).toBe("cv/x.pdf");
  });

  it("rejects edits outside the summary and experience bullets, invalid content and invalid options", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u);
    const bad = [
      { ...CONTENT, cvText: CV.replace("Acme Corp", "Google") },
      { ...CONTENT, cvText: CV.replace("- AWS Certified", "- PhD Physics") },
      { ...CONTENT, cvText: CV + "\n- Extra bullet" },
      { ...CONTENT, answers: { ...CONTENT.answers, q2: "Maybe" } },
      { cvText: 5 } as unknown as AppContent,
    ];
    for (const e of bad) await expect(actions.approveApplication(a.id, await opened(a.id), e)).rejects.toThrow();
    expect((await get(a.id)).status).toBe("ready_for_review");
  });

  it("re-prepares instead of queueing when the profile changed after preparation (R26)", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u, "ready_for_review", { preparedAt: new Date(Date.now() - 120_000) });
    expect(await actions.approveApplication(a.id, await opened(a.id), CONTENT)).toEqual({ status: "preparing", message: "Re-preparing with your updated profile." });
    expect((await get(a.id)).status).toBe("preparing");
  });

  it("refuses a review form opened before the application was prepared again, and changes nothing", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u);
    const stale = new Date(a.preparedAt!.getTime() - 5_000).toISOString();
    const edited = { ...CONTENT, answers: { q1: "Green", q2: "Yes" } };
    await expect(actions.approveApplication(a.id, stale, edited)).rejects.toThrow("This application changed since you opened it. Reload to see the latest.");
    await expect(actions.approveApplication(a.id, "", edited)).rejects.toThrow(/changed since you opened it/);
    expect(await get(a.id)).toMatchObject({ status: "ready_for_review", content: CONTENT, cvPdfKey: "cv/x.pdf" });
  });

  it("saveStandingAnswers bumps updated_at, so a later approve re-prepares", async () => {
    const u = await mkUser();
    as(u);
    const [before] = await db().select().from(profiles).where(eq(profiles.userId, u));
    const a = await mkApp(u);
    await actions.saveStandingAnswers({ other: {}, noticePeriod: "1 month" });
    const [after] = await db().select().from(profiles).where(eq(profiles.userId, u));
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
    expect(after.updatedAt.getTime()).toBeGreaterThan(a.preparedAt!.getTime());
    expect((await actions.approveApplication(a.id, await opened(a.id), CONTENT)).status).toBe("preparing");
  });

  it("saveProfile bumps updated_at, so a later approve re-prepares", async () => {
    const u = await mkUser();
    as(u);
    const a = await mkApp(u);
    await actions.saveProfile({ ...profile, summary: "Changed." });
    expect((await actions.approveApplication(a.id, await opened(a.id), CONTENT)).status).toBe("preparing");
  });
});

describe("ownership (R27)", () => {
  it("another user's application behaves like not-found everywhere", async () => {
    const owner = await mkUser();
    const other = await mkUser();
    const a = await mkApp(owner);
    const n = await mkApp(owner, "needs_input", { content: { ...CONTENT, unanswered: [{ id: "q1", label: "Favourite colour?" }] } });
    await storeFile(`cv/${a.id}.pdf`, Buffer.from("%PDF-1.4 test"), "application/pdf");
    await db().update(applications).set({ cvPdfKey: `cv/${a.id}.pdf` }).where(eq(applications.id, a.id));

    as(other);
    await expect(actions.approveApplication(a.id, await opened(a.id), CONTENT)).rejects.toThrow(/not found/i);
    await expect(actions.submitAnswers(n.id, { q1: "Red" })).rejects.toThrow(/not found/i);
    await expect(actions.setManualStatus(a.id, "offer")).rejects.toThrow(/not found/i);
    await expect(actions.setManualStatus("not-a-uuid", "offer")).rejects.toThrow(/not found/i);
    const req = new Request("http://localhost/files");
    expect((await fileRoute(req, { params: Promise.resolve({ id: a.id, kind: "cv" }) })).status).toBe(404);
    expect((await get(a.id))).toMatchObject({ status: "ready_for_review", outcome: null });
    expect((await get(n.id)).status).toBe("needs_input");

    as(owner);
    const res = await fileRoute(req, { params: Promise.resolve({ id: a.id, kind: "cv" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect((await fileRoute(req, { params: Promise.resolve({ id: a.id, kind: "screenshot" }) })).status).toBe(404); // none stored
    await actions.setManualStatus(a.id, "interview");
    expect((await get(a.id)).outcome).toBe("interview");
    await actions.submitAnswers(n.id, { q1: "Red" });
    expect((await get(n.id)).status).toBe("preparing");
    expect(await db().select().from(savedAnswers)).toHaveLength(1);
  });

  it("a signed-out request for a file is not found", async () => {
    as("");
    const res = await fileRoute(new Request("http://localhost/files"), { params: Promise.resolve({ id: crypto.randomUUID(), kind: "cv" }) });
    expect(res.status).toBe(404);
  });
});

describe("addJobLink", () => {
  const feed = (k: string) => readFileSync(`${import.meta.dirname}/../../worker/test/fixtures/feeds/${k}.json`, "utf8");

  it("stores the form URL for pasted Lever and Ashby links", async () => {
    as(await mkUser());
    const lv = JSON.parse(feed("lever"))[0];
    vi.stubGlobal("fetch", async () => new Response(feed("lever")));
    const a = await actions.addJobLink(lv.hostedUrl);
    if (!("jobId" in a)) throw new Error(a.error);
    expect((await db().select().from(jobs).where(eq(jobs.id, a.jobId)))[0].url).toBe(`${lv.hostedUrl}/apply`);

    const ab = JSON.parse(feed("ashby")).jobs[0];
    vi.stubGlobal("fetch", async () => new Response(feed("ashby")));
    const b = await actions.addJobLink(ab.jobUrl);
    if (!("jobId" in b)) throw new Error(b.error);
    expect((await db().select().from(jobs).where(eq(jobs.id, b.jobId)))[0].url).toBe(`${ab.jobUrl}/application`);
  });

  it("rejects anything parseJobUrl rejects, without fetching", async () => {
    as(await mkUser());
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    for (const url of ["https://linkedin.com/jobs/1", "javascript:alert(1)", "not a url"])
      expect(await actions.addJobLink(url)).toHaveProperty("error");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("prepareApplication", () => {
  it("starts a preparing application for the session user", async () => {
    const u = await mkUser();
    as(u);
    const jobId = await mkJob();
    const r = await actions.prepareApplication(jobId);
    if (!("id" in r)) throw new Error(r.error);
    expect(await get(r.id)).toMatchObject({ userId: u, jobId, status: "preparing" });
    expect(await actions.prepareApplication(jobId)).toHaveProperty("error"); // one per (user, job)
  });
});

describe("uploadCv", () => {
  const form = (f: Buffer, type: string) => {
    const fd = new FormData();
    fd.set("cv", new File([new Uint8Array(f)], "cv", { type }));
    return fd;
  };

  it("shows the exact message for an unreadable CV", async () => {
    as(await mkUser());
    expect(await actions.uploadCv(form(fixture("cv/scanned.pdf"), "application/pdf"))).toEqual({
      error: "We couldn't read text from this file. Try a PDF exported from Word or Google Docs, not a scan.",
    });
  });

  it("saves the extracted profile without keeping the file", async () => {
    const [u] = await db().insert(users).values({ email: "new@x.io" }).returning();
    as(u.id);
    setLlm((async () => ({ contact: { name: "Jane Doe", email: "jane@x.io" }, summary: "Hi" })) as unknown as Llm);
    expect(await actions.uploadCv(form(fixture("cv/sample.pdf"), "application/pdf"))).toEqual({ ok: true });
    const [p] = await db().select().from(profiles).where(eq(profiles.userId, u.id));
    expect(p.data.contact.name).toBe("Jane Doe");
    expect(p.originalFileKey).toBeNull();
  });
});
