import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../src/client.ts";
import { applications, companies, jobs, matches, preferences, users } from "../src/schema.ts";
import { appliedToday, claimNext, expireStale, startApplication, transition } from "../src/queue.ts";

let userId: string;
let seq = 0;
beforeEach(async () => {
  seq = 0;
  [{ id: userId }] = await db().insert(users).values({ email: "u@x.io" }).returning({ id: users.id });
  await db().insert(preferences).values({ userId, dailyCap: 3 });
});
async function mkJob() {
  const n = ++seq;
  const [co] = await db().insert(companies).values({ name: "Acme", atsKind: "lever", boardSlug: `a${n}` }).returning();
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: "Eng", url: `https://x/${n}` }).returning();
  return j.id;
}
const mkApp = async (o: Partial<typeof applications.$inferInsert> = {}) =>
  (await db().insert(applications).values({ userId, jobId: await mkJob(), ...o }).returning())[0];

describe("claimNext", () => {
  it("concurrent claims get different rows", async () => {
    await mkApp(); await mkApp();
    const [a, b] = await Promise.all([claimNext(["preparing"]), claimNext(["preparing"])]);
    expect(a && b && a.id !== b.id).toBe(true);
  });
  it("one row, two claims: one null", async () => {
    await mkApp();
    const r = await Promise.all([claimNext(["preparing"]), claimNext(["preparing"])]);
    expect(r.filter(Boolean)).toHaveLength(1);
  });
  it("only takes requested statuses", async () => {
    await mkApp({ status: "submitted" });
    expect(await claimNext(["preparing", "queued"])).toBeNull();
  });
  it("a just-claimed row is not re-claimed, a 16 minute old claim is", async () => {
    const a = await mkApp();
    expect((await claimNext(["preparing"]))?.id).toBe(a.id);
    expect(await claimNext(["preparing"])).toBeNull();
    await db().update(applications).set({ claimedAt: new Date(Date.now() - 16 * 60_000) }).where(eq(applications.id, a.id));
    expect((await claimNext(["preparing"]))?.id).toBe(a.id);
  });
});

describe("transition", () => {
  it("moves the row, clears the claim, applies the patch", async () => {
    const a = await mkApp({ claimedAt: new Date() });
    expect(await transition(a.id, ["preparing"], "queued", { reason: "r" })).toBe(true);
    const [row] = await db().select().from(applications).where(eq(applications.id, a.id));
    expect(row).toMatchObject({ status: "queued", reason: "r", claimedAt: null });
  });
  it("returns false when the row is not in from", async () => {
    const a = await mkApp({ status: "submitted" });
    expect(await transition(a.id, ["preparing"], "queued")).toBe(false);
  });
});

describe("startApplication", () => {
  it("cap holds under concurrency", async () => {
    const ids = await Promise.all(Array.from({ length: 10 }, mkJob));
    const r = await Promise.all(ids.map((j) => startApplication(userId, j, "user")));
    expect(r.filter(Boolean)).toHaveLength(3);
    expect(await appliedToday(userId)).toBe(3);
  });
  it("duplicate (user, job) returns null", async () => {
    const j = await mkJob();
    expect(await startApplication(userId, j, "user")).toBeTruthy();
    expect(await startApplication(userId, j, "user")).toBeNull();
  });
  it("skipped applications free the slot", async () => {
    const [a, b, c, d] = await Promise.all([mkJob(), mkJob(), mkJob(), mkJob()]);
    const id = await startApplication(userId, a, "user");
    await startApplication(userId, b, "user"); await startApplication(userId, c, "user");
    expect(await startApplication(userId, d, "user")).toBeNull();
    await db().update(applications).set({ status: "skipped" }).where(eq(applications.id, id!));
    expect(await startApplication(userId, d, "user")).toBeTruthy();
  });
  it("yesterday's applications do not count", async () => {
    const a = await mkApp();
    await db().update(applications).set({ createdAt: new Date(Date.now() - 25 * 3600_000) }).where(eq(applications.id, a.id));
    expect(await appliedToday(userId)).toBe(0);
  });
  it("no preferences row means no start", async () => {
    await db().delete(preferences);
    expect(await startApplication(userId, await mkJob(), "user")).toBeNull();
  });
});

describe("startApplication policy (R15)", () => {
  const consent = () => db().update(preferences).set({ autoConsentAt: new Date() }).where(eq(preferences.userId, userId));
  const mkMatch = (jobId: string, state: "new" | "dismissed" = "new") => db().insert(matches).values({ userId, jobId, score: 90, state });
  it("auto returns null when consent was revoked or mode is review", async () => {
    await consent();
    const j = await mkJob(); await mkMatch(j);
    await db().update(preferences).set({ autoConsentAt: null }).where(eq(preferences.userId, userId));
    expect(await startApplication(userId, j, "auto")).toBeNull();
    await consent();
    await db().update(preferences).set({ mode: "review" }).where(eq(preferences.userId, userId));
    expect(await startApplication(userId, j, "auto")).toBeNull();
  });
  it("closed job returns null for both sources", async () => {
    await consent();
    const j = await mkJob(); await mkMatch(j);
    await db().update(jobs).set({ closedAt: new Date() }).where(eq(jobs.id, j));
    expect(await startApplication(userId, j, "auto")).toBeNull();
    expect(await startApplication(userId, j, "user")).toBeNull();
  });
  it("auto with a dismissed match returns null and inserts nothing", async () => {
    await consent();
    const j = await mkJob(); await mkMatch(j, "dismissed");
    expect(await startApplication(userId, j, "auto")).toBeNull();
    expect(await db().select().from(applications)).toHaveLength(0);
  });
  it("user works in review mode and marks the match applied", async () => {
    await db().update(preferences).set({ mode: "review" }).where(eq(preferences.userId, userId));
    const j = await mkJob(); await mkMatch(j, "dismissed");
    expect(await startApplication(userId, j, "user")).toBeTruthy();
    expect((await db().select().from(matches))[0].state).toBe("applied");
  });
});

describe("expireStale", () => {
  it("skips expired needs_tap and needs_input only", async () => {
    const past = new Date(Date.now() - 1000), future = new Date(Date.now() + 3600_000);
    const t = await mkApp({ status: "needs_tap", tapExpiresAt: past, tapToken: "expired-token" });
    const i = await mkApp({ status: "needs_input", inputExpiresAt: past });
    const t2 = await mkApp({ status: "needs_tap", tapExpiresAt: future, tapToken: "live-token" });
    await expireStale();
    const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];
    expect(await get(t.id)).toMatchObject({ status: "skipped", reason: "tap-expired", tapToken: null }); // a dead link
    expect((await get(t2.id)).tapToken).toBe("live-token");
    expect(await get(i.id)).toMatchObject({ status: "skipped", reason: "input-expired" });
    expect((await get(t2.id)).status).toBe("needs_tap");
  });
  it("ready_for_review unchanged for 7 days is skipped review-expired (R40)", async () => {
    const old = await mkApp({ status: "ready_for_review" });
    const fresh = await mkApp({ status: "ready_for_review" });
    await db().execute(sql`update applications set updated_at = now() - interval '7 days 1 minute' where id = ${old.id}`);
    await db().execute(sql`update applications set updated_at = now() - interval '6 days 23 hours' where id = ${fresh.id}`);
    await expireStale();
    const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];
    expect(await get(old.id)).toMatchObject({ status: "skipped", reason: "review-expired", claimedAt: null });
    expect((await get(fresh.id)).status).toBe("ready_for_review");
  });
  it("a running row untouched for 30 minutes is failed/unconfirmed, never re-queued", async () => {
    const old = await mkApp({ status: "running" });
    const fresh = await mkApp({ status: "running" });
    await db().execute(sql`update applications set updated_at = now() - interval '31 minutes' where id = ${old.id}`);
    await db().execute(sql`update applications set updated_at = now() - interval '29 minutes' where id = ${fresh.id}`);
    await expireStale();
    const get = async (id: string) => (await db().select().from(applications).where(eq(applications.id, id)))[0];
    expect(await get(old.id)).toMatchObject({ status: "failed", reason: "unconfirmed", claimedAt: null, attempts: 0 });
    expect((await get(fresh.id)).status).toBe("running");
  });
});
