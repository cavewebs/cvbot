import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { companies, db, jobs } from "@cvbot/db";
import { addJobFromUrl, ingestCompany, seedCompanies } from "../src/ingest.ts";
import { fixture } from "./helpers.ts";

const feedOf = (n: number) => {
  const d = JSON.parse(fixture("lever")).slice(0, n);
  return (async () => new Response(JSON.stringify(d))) as unknown as typeof fetch;
};
const mkCompany = async () =>
  (await db().insert(companies).values({ name: "Acme", atsKind: "lever", boardSlug: "acme" }).returning())[0];

describe("ingest", () => {
  it("adds new and closes missing", async () => {
    const co = await mkCompany();
    expect(await ingestCompany(co.id, feedOf(3))).toEqual({ added: 3, closed: 0 });
    expect(await ingestCompany(co.id, feedOf(2))).toEqual({ added: 0, closed: 1 });
    const rows = await db().select().from(jobs);
    expect(rows.filter((r) => r.closedAt === null)).toHaveLength(2);
    expect(rows.filter((r) => r.closedAt !== null)).toHaveLength(1);
    expect((await db().select().from(companies).where(eq(companies.id, co.id)))[0].lastFetchedAt).not.toBeNull();
  });

  it("reopens a closed job that reappears", async () => {
    const co = await mkCompany();
    await ingestCompany(co.id, feedOf(3));
    await ingestCompany(co.id, feedOf(2));
    expect(await ingestCompany(co.id, feedOf(3))).toEqual({ added: 0, closed: 0 });
    expect((await db().select().from(jobs)).every((r) => r.closedAt === null)).toBe(true);
  });

  it("leaves open jobs open when the fetch fails or the feed is empty", async () => {
    const co = await mkCompany();
    await ingestCompany(co.id, feedOf(3));
    const bad = (async () => new Response("x", { status: 500 })) as unknown as typeof fetch;
    await expect(ingestCompany(co.id, bad)).rejects.toThrow();
    expect(await ingestCompany(co.id, feedOf(0))).toEqual({ added: 0, closed: 0 });
    expect((await db().select().from(jobs)).every((r) => r.closedAt === null)).toBe(true);
  });

  it("is idempotent", async () => {
    const co = await mkCompany();
    await ingestCompany(co.id, feedOf(3));
    expect(await ingestCompany(co.id, feedOf(3))).toEqual({ added: 0, closed: 0 });
    expect(await db().select().from(jobs)).toHaveLength(3);
  });

  it("does not close another company's jobs", async () => {
    const a = await mkCompany();
    const b = (await db().insert(companies).values({ name: "B", atsKind: "lever", boardSlug: "b" }).returning())[0];
    await ingestCompany(a.id, feedOf(3));
    await ingestCompany(b.id, feedOf(1));
    expect((await db().select().from(jobs).where(eq(jobs.companyId, a.id))).every((r) => r.closedAt === null)).toBe(true);
  });
});

describe("addJobFromUrl", () => {
  it("adds a job found in the feed, creating its company", async () => {
    const id = JSON.parse(fixture("lever"))[0].id;
    const r = await addJobFromUrl(`https://jobs.lever.co/acme/${id}`, feedOf(3));
    expect(r).toHaveProperty("jobId");
    expect(await db().select().from(companies)).toHaveLength(1);
  });
  it("stores the form URL, not the posting page, for pasted Lever and Ashby links", async () => {
    const lv = JSON.parse(fixture("lever"))[0];
    const a = await addJobFromUrl(lv.hostedUrl, feedOf(3));
    if (!("jobId" in a)) throw new Error("not added");
    expect((await db().select().from(jobs).where(eq(jobs.id, a.jobId)))[0].url).toBe(`${lv.hostedUrl}/apply`);
    const ab = JSON.parse(fixture("ashby")).jobs[0];
    const b = await addJobFromUrl(ab.jobUrl, (async () => new Response(fixture("ashby"))) as unknown as typeof fetch);
    if (!("jobId" in b)) throw new Error("not added");
    expect((await db().select().from(jobs).where(eq(jobs.id, b.jobId)))[0].url).toBe(`${ab.jobUrl}/application`);
  });
  it("a pasted board name in other capitals resolves to the existing company and job (no second application)", async () => {
    const co = await mkCompany(); // stored as "acme"
    await ingestCompany(co.id, feedOf(3));
    const id = JSON.parse(fixture("lever"))[0].id;
    const r = await addJobFromUrl(`https://jobs.lever.co/Acme/${id}`, feedOf(3));
    const [existing] = await db().select().from(jobs).where(eq(jobs.externalId, id));
    expect(r).toEqual({ jobId: existing.id });
    expect(await db().select().from(companies)).toHaveLength(1);
    expect(await db().select().from(jobs)).toHaveLength(3);
    // Any writer (seed included): the same board in other capitals is the same company.
    await db().insert(companies).values({ name: "ACME", atsKind: "lever", boardSlug: "ACME" }).onConflictDoNothing();
    expect(await db().select().from(companies)).toHaveLength(1);
  });
  it("reports unsupported and not_found", async () => {
    expect(await addJobFromUrl("https://linkedin.com/jobs/1", feedOf(3))).toEqual({ error: "unsupported" });
    expect(await addJobFromUrl("https://jobs.lever.co/acme/nope", feedOf(3))).toEqual({ error: "not_found" });
  });
});

describe("seedCompanies", () => {
  it("is idempotent and has ~60 entries", async () => {
    await seedCompanies();
    const n = (await db().select().from(companies)).length;
    expect(n).toBeGreaterThanOrEqual(55);
    await seedCompanies();
    expect(await db().select().from(companies)).toHaveLength(n);
  });
});
