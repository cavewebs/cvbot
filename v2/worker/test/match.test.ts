import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { companies, db, jobs, matches, preferences, profiles, users } from "@cvbot/db";
import { LlmParseError, setLlm, type Llm } from "../src/llm.ts";
import { candidateJobs, scoreNewMatches } from "../src/match.ts";

let userId: string;
let seq = 0;
const PROFILE = { contact: { name: "Jane", email: "j@x.io" }, summary: "", experience: [], education: [], skills: [], certifications: [] } as never;

beforeEach(async () => {
  seq = 0;
  [{ id: userId }] = await db().insert(users).values({ email: "u@x.io" }).returning({ id: users.id });
  await db().insert(profiles).values({ userId, data: PROFILE });
});
afterEach(() => setLlm(null));

const prefs = (p: Partial<typeof preferences.$inferInsert> = {}) =>
  db().insert(preferences).values({ userId, keywords: [], locations: [], remoteOk: false, ...p });
async function mkJob(o: { title?: string; location?: string | null; remote?: boolean | null; company?: string; closed?: boolean } = {}) {
  const n = ++seq;
  const name = o.company ?? "Acme";
  const [co] = await db().insert(companies).values({ name, atsKind: "lever", boardSlug: `${name}-${n}` }).returning();
  const [j] = await db().insert(jobs).values({
    companyId: co.id, externalId: `e${n}`, title: o.title ?? "Engineer", location: o.location ?? null,
    remote: o.remote ?? null, description: "d", url: `https://x/${n}`, closedAt: o.closed ? new Date() : null,
    postedAt: new Date(2026, 0, n),
  }).returning();
  return j;
}
const fake = (score = 80): Llm & { calls: number } => {
  const f = (async () => { f.calls++; return { score, reason: "ok" }; }) as unknown as Llm & { calls: number };
  f.calls = 0;
  return f;
};
const titles = async (limit = 50) => (await candidateJobs(userId, limit)).map((j) => j.title);

describe("candidateJobs", () => {
  it("filters by keyword and location", async () => {
    await prefs({ keywords: ["react"], locations: ["london"] });
    await mkJob({ title: "Senior React Dev", location: "London, UK" });
    await mkJob({ title: "Senior React Dev", location: "Paris" });
    await mkJob({ title: "Go Dev", location: "London, UK" });
    await mkJob({ title: "React Dev", location: "London", closed: true });
    expect(await titles()).toEqual(["Senior React Dev"]);
  });
  it("remote_ok includes remote jobs anywhere", async () => {
    await prefs({ locations: ["london"], remoteOk: true });
    await mkJob({ title: "A", location: "Tokyo", remote: true });
    await mkJob({ title: "B", location: "Tokyo", remote: false });
    await mkJob({ title: "C", location: "London" });
    expect((await titles()).sort()).toEqual(["A", "C"]);
  });
  it("excluded company never appears", async () => {
    await prefs({ excludedCompanies: ["acme"] });
    await mkJob({ company: "ACME" });
    await mkJob({ company: "Other", title: "Keep" });
    expect(await titles()).toEqual(["Keep"]);
  });
  it("returns newest first and honours limit; no filters when prefs empty", async () => {
    await prefs();
    await mkJob({ title: "old" }); await mkJob({ title: "new" });
    expect(await titles()).toEqual(["new", "old"]);
    expect(await titles(1)).toEqual(["new"]);
  });
});

describe("scoreNewMatches", () => {
  it("already-scored jobs are not rescored", async () => {
    await prefs(); await mkJob(); await mkJob();
    const f = fake(); setLlm(f);
    expect(await scoreNewMatches(userId)).toBe(2);
    expect(await scoreNewMatches(userId)).toBe(0);
    expect(f.calls).toBe(2);
    expect(await db().select().from(matches).where(eq(matches.userId, userId))).toHaveLength(2);
  });
  it("scores at most perRun jobs", async () => {
    await prefs(); for (let i = 0; i < 5; i++) await mkJob();
    const f = fake(); setLlm(f);
    expect(await scoreNewMatches(userId, 3)).toBe(3);
    expect(f.calls).toBe(3);
  });
  it("skips a job whose scoring fails to parse, keeps going", async () => {
    await prefs(); await mkJob({ title: "bad" }); await mkJob({ title: "good" });
    setLlm((async (o: { user: string }) => { if (o.user.includes("bad")) throw new LlmParseError(); return { score: 90, reason: "r" }; }) as never);
    expect(await scoreNewMatches(userId)).toBe(1);
  });
  it("propagates other errors", async () => {
    await prefs(); await mkJob();
    setLlm((async () => { throw new Error("boom"); }) as never);
    await expect(scoreNewMatches(userId)).rejects.toThrow("boom");
  });
});
