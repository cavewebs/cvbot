import { afterEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { applications, companies, db, jobs, users, type Application } from "@cvbot/db";
import { runDigests, sendDigest, sendTapNow, setSender, type Mail } from "../src/notify.ts";

process.env.PUBLIC_URL = "https://app.example.test/";

const NOW = new Date("2026-12-14T09:00:00Z");
const SINCE = new Date("2026-12-13T08:00:00Z");
const inWindow = new Date("2026-12-14T03:00:00Z");

let sent: Mail[] = [];
const fakeSend = async (m: Mail) => { sent.push(m); };
afterEach(() => { sent = []; setSender(null); vi.unstubAllEnvs(); });

let seq = 0;
async function mkUser(email = `u${++seq}@x.io`) {
  const [u] = await db().insert(users).values({ email }).returning();
  return u;
}
async function mkApp(userId: string, o: { company?: string; title?: string; status: Application["status"]; patch?: Partial<Application> }) {
  const n = ++seq;
  const [co] = await db().insert(companies).values({ name: o.company ?? "Acme", atsKind: "greenhouse", boardSlug: `a${n}` }).returning();
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: o.title ?? "Engineer", url: `https://boards.greenhouse.io/a/${n}` }).returning();
  const [app] = await db().insert(applications).values({ userId, jobId: j.id, status: o.status, updatedAt: inWindow, ...(o.status === "submitted" ? { submittedAt: inWindow } : {}), ...o.patch }).returning();
  return app;
}

describe("sendDigest", () => {
  it("digest lists each section", async () => {
    setSender(fakeSend);
    const u = await mkUser("jane@x.io");
    const sub = await mkApp(u.id, { company: "SubCo", title: "Dev", status: "submitted", patch: { submittedAt: inWindow } });
    const rev = await mkApp(u.id, { status: "ready_for_review" });
    const inp = await mkApp(u.id, { status: "needs_input" });
    const tap = await mkApp(u.id, { status: "needs_tap", patch: { tapToken: "tok123", tapExpiresAt: new Date(NOW.getTime() + 3_600_000) } });
    await mkApp(u.id, { company: "GhostCo", status: "failed", patch: { reason: "unconfirmed" } });
    await mkApp(u.id, { company: "BrokenCo", status: "failed", patch: { reason: "error: boom" } });
    await mkApp(u.id, { status: "skipped", patch: { reason: "closed" } });
    await mkApp(u.id, { status: "skipped", patch: { reason: "closed" } });
    await mkApp(u.id, { status: "skipped", patch: { reason: "needs-upload" } });
    await mkApp(u.id, { status: "skipped", patch: { reason: "dry-run" } });
    await mkApp(u.id, { company: "OldCo", status: "submitted", patch: { updatedAt: new Date("2026-12-01T00:00:00Z"), submittedAt: new Date("2026-12-01T00:00:00Z") } });

    expect(await sendDigest(u.id, SINCE, NOW)).toBe(true);
    expect(sent).toHaveLength(1);
    const m = sent[0];
    expect(m.to).toBe("jane@x.io");
    for (const body of [m.html, m.text]) {
      expect(body).toContain("SubCo");
      expect(body).toContain("Dev");
      expect(body).toContain(`https://app.example.test/review/${rev.id}`);
      expect(body).toContain(`https://app.example.test/applications/${inp.id}`);
      expect(body).toContain("https://app.example.test/tap/tok123");
      expect(body).toContain("GhostCo");
      expect(body).not.toContain("BrokenCo"); // plain failures are retried or skipped, not reported here
      expect(body).not.toContain("OldCo");
      expect(body).toMatch(/closed:? ?\(?2/i);
      expect(body).toMatch(/needs-upload:? ?\(?1/i);
      expect(body).not.toContain("dry-run");
    }
    expect(tap.id).toBeTruthy();
  });

  it("empty day sends nothing", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    await mkApp(u.id, { status: "skipped", patch: { reason: "dry-run" } }); // noise alone is not a digest
    await mkApp(u.id, { status: "submitted", patch: { updatedAt: new Date("2026-12-01T00:00:00Z"), submittedAt: new Date("2026-12-01T00:00:00Z") } });
    expect(await sendDigest(u.id, SINCE, NOW)).toBe(false);
    expect(sent).toEqual([]);
  });

  it("does not re-list a submission after an outcome edit", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    const old = new Date("2026-12-01T00:00:00Z");
    await mkApp(u.id, { company: "DoneCo", status: "submitted", patch: { submittedAt: old, updatedAt: old } });
    expect(await sendDigest(u.id, SINCE, NOW)).toBe(false);
    await db().update(applications).set({ outcome: "interview" }).where(eq(applications.userId, u.id)); // bumps updated_at
    expect(await sendDigest(u.id, SINCE, NOW)).toBe(false);
    expect(sent).toEqual([]);
  });

  it("leaves out an expired tap", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    await mkApp(u.id, { status: "needs_tap", patch: { tapToken: "old", tapExpiresAt: new Date(NOW.getTime() - 1) } });
    expect(await sendDigest(u.id, SINCE, NOW)).toBe(false);
  });

  it("escapes employer text in the html part", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    await mkApp(u.id, { company: "<script>alert(1)</script>", title: "A & B", status: "submitted" });
    await sendDigest(u.id, SINCE, NOW);
    expect(sent[0].html).not.toContain("<script>");
    expect(sent[0].html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(sent[0].html).toContain("A &amp; B");
    expect(sent[0].text).toContain("<script>alert(1)</script>");
  });

  it("throws a configuration error without a key or sender address", async () => {
    const u = await mkUser();
    await mkApp(u.id, { status: "submitted" });
    vi.stubEnv("AUTH_RESEND_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    await expect(sendDigest(u.id, SINCE, NOW)).rejects.toThrow(/AUTH_RESEND_KEY|EMAIL_FROM/);
  });

  it("posts to Resend with the key and sender", async () => {
    const u = await mkUser("jane@x.io");
    await mkApp(u.id, { status: "submitted" });
    vi.stubEnv("AUTH_RESEND_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "Jobs <jobs@x.io>");
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    try {
      await sendDigest(u.id, SINCE, NOW);
    } finally {
      vi.unstubAllGlobals();
    }
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(JSON.parse(init.body as string)).toMatchObject({ from: "Jobs <jobs@x.io>", to: ["jane@x.io"] });
  });
});

describe("sendTapNow", () => {
  const tapApp = async (userId: string, company = "Acme") =>
    mkApp(userId, { company, status: "needs_tap", patch: { tapToken: "abc_DEF", tapExpiresAt: new Date(NOW.getTime() + 86_400_000) } });

  it("tap mail contains the link and expiry", async () => {
    setSender(fakeSend);
    const u = await mkUser("jane@x.io");
    const app = await tapApp(u.id, "Globex\r\nBcc: x@evil.io");
    await sendTapNow(app.id);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("jane@x.io");
    expect(sent[0].subject).toBe("One tap needed: Globex Bcc: x@evil.io application");
    for (const body of [sent[0].html, sent[0].text]) {
      expect(body).toContain("https://app.example.test/tap/abc_DEF");
      expect(body).toMatch(/24 hours/);
    }
  });

  it("does nothing once the application is no longer needs_tap", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    const app = await tapApp(u.id);
    await db().update(applications).set({ status: "skipped" }).where(eq(applications.id, app.id));
    await sendTapNow(app.id);
    expect(sent).toEqual([]);
  });

  it("does nothing without a token", async () => {
    setSender(fakeSend);
    const u = await mkUser();
    const app = await mkApp(u.id, { status: "needs_tap" });
    await sendTapNow(app.id);
    expect(sent).toEqual([]);
  });
});

describe("runDigests", () => {
  const at = (iso: string) => new Date(iso);
  const setup = async () => {
    const u = await mkUser();
    await mkApp(u.id, { status: "submitted", patch: { updatedAt: at("2026-12-14T07:00:00Z") } });
    return u;
  };
  const sentAt = async (id: string) => (await db().select().from(users).where(eq(users.id, id)))[0].digestSentAt;

  it("does nothing before 08:00 UTC", async () => {
    const u = await setup();
    const send = vi.fn(async () => true);
    await runDigests(at("2026-12-14T07:45:00Z"), send);
    expect(send).not.toHaveBeenCalled();
    expect(await sentAt(u.id)).toBeNull();
  });

  it("two ticks after 08:00 send once; first run looks back 24h", async () => {
    const u = await setup();
    const send = vi.fn(async () => true);
    await runDigests(at("2026-12-14T08:05:00Z"), send);
    await runDigests(at("2026-12-14T08:20:00Z"), send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(u.id, at("2026-12-13T08:05:00Z"));
    expect(await sentAt(u.id)).toEqual(at("2026-12-14T08:05:00Z"));
    // next day: since is the previous send
    await runDigests(at("2026-12-15T08:00:00Z"), send);
    expect(send).toHaveBeenLastCalledWith(u.id, at("2026-12-14T08:05:00Z"));
  });

  it("marks sent when there was nothing to send", async () => {
    const u = await setup();
    await runDigests(at("2026-12-14T08:05:00Z"), async () => false);
    expect(await sentAt(u.id)).toEqual(at("2026-12-14T08:05:00Z"));
  });

  it("a failed send retries on the next tick and does not block other users", async () => {
    const a = await setup();
    const b = await setup();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    let failA = true;
    const send = vi.fn(async (id: string) => { if (id === a.id && failA) throw new Error("down"); return true; });
    await runDigests(at("2026-12-14T08:05:00Z"), send);
    expect(await sentAt(a.id)).toBeNull();
    expect(await sentAt(b.id)).toEqual(at("2026-12-14T08:05:00Z"));
    failA = false;
    await runDigests(at("2026-12-14T08:20:00Z"), send);
    expect(await sentAt(a.id)).toEqual(at("2026-12-14T08:20:00Z"));
    expect(send.mock.calls.filter(([id]) => id === b.id)).toHaveLength(1);
    err.mockRestore();
  });
});
