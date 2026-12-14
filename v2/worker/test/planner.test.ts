import { beforeEach, describe, expect, it, vi } from "vitest";
import { applications, companies, db, jobs, matches, preferences, users } from "@cvbot/db";
import { eq } from "drizzle-orm";
import { planAuto } from "../src/planner.ts";

let seq = 0;
beforeEach(() => { seq = 0; });
async function mkUser(p: Partial<typeof preferences.$inferInsert> = {}) {
  const n = ++seq;
  const [{ id }] = await db().insert(users).values({ email: `u${n}@x.io` }).returning({ id: users.id });
  await db().insert(preferences).values({ userId: id, mode: "auto", autoConsentAt: new Date(), dailyCap: 2, minScore: 75, ...p });
  return id;
}
async function mkMatch(userId: string, score: number, o: { closed?: boolean; state?: "new" | "dismissed" } = {}) {
  const n = ++seq;
  const [co] = await db().insert(companies).values({ name: "Acme", atsKind: "lever", boardSlug: `a${n}` }).returning();
  const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${n}`, title: "Eng", url: `https://x/${n}`, closedAt: o.closed ? new Date() : null }).returning();
  await db().insert(matches).values({ userId, jobId: j.id, score, state: o.state ?? "new" });
  return j.id;
}
const appsOf = async (userId: string) => (await db().select().from(applications).where(eq(applications.userId, userId))).map((a) => a.jobId);

describe("planAuto", () => {
  it("starts the best matches up to the cap and marks them applied", async () => {
    const u = await mkUser();
    const [lo, mid, hi] = [await mkMatch(u, 80), await mkMatch(u, 85), await mkMatch(u, 95)];
    expect(await planAuto()).toBe(2);
    expect((await appsOf(u)).sort()).toEqual([mid, hi].sort());
    const [m] = await db().select().from(matches).where(eq(matches.jobId, hi));
    expect(m.state).toBe("applied");
    expect(await appsOf(u)).not.toContain(lo);
  });
  it("auto mode never runs without consent", async () => {
    const u = await mkUser({ autoConsentAt: null });
    await mkMatch(u, 99);
    expect(await planAuto()).toBe(0);
  });
  it("review mode users are not planned", async () => {
    const u = await mkUser({ mode: "review" });
    await mkMatch(u, 99);
    expect(await planAuto()).toBe(0);
  });
  it("respects min_score", async () => {
    const u = await mkUser({ minScore: 90 });
    await mkMatch(u, 89); const ok = await mkMatch(u, 90);
    await planAuto();
    expect(await appsOf(u)).toEqual([ok]);
  });
  it("ignores closed jobs and non-new matches", async () => {
    const u = await mkUser();
    await mkMatch(u, 99, { closed: true }); await mkMatch(u, 99, { state: "dismissed" });
    expect(await planAuto()).toBe(0);
  });
  it("counts today's existing applications against the cap, and skipped ones free the slot", async () => {
    const u = await mkUser();
    await mkMatch(u, 90); await mkMatch(u, 91); await mkMatch(u, 92);
    expect(await planAuto()).toBe(2);
    expect(await planAuto()).toBe(0);
    await db().update(applications).set({ status: "skipped" }).where(eq(applications.userId, u));
    expect(await planAuto()).toBe(1);
  });
  it("one failing user does not stop the others", async () => {
    const bad = await mkUser(); await mkMatch(bad, 90);
    const good = await mkUser(); const j = await mkMatch(good, 90);
    const queue = await import("@cvbot/db");
    const orig = queue.startApplication;
    const spy = vi.spyOn(queue, "startApplication").mockImplementation(async (uid, ...rest) => {
      if (uid === bad) throw new Error("boom");
      return orig(uid, ...rest);
    });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await planAuto()).toBe(1);
    expect(await appsOf(good)).toEqual([j]);
    spy.mockRestore(); err.mockRestore();
  });
});
