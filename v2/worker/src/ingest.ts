import { readFileSync } from "node:fs";
import { and, eq, isNull, notInArray, sql } from "drizzle-orm";
import { db, companies, jobs } from "@cvbot/db";
import { fetchFeed, parseJobUrl, type NormalizedJob } from "./feeds/index.ts";
import type { FetchFn } from "./feeds/types.ts";

const jobValues = (companyId: string, j: NormalizedJob) => ({
  companyId,
  externalId: j.externalId,
  title: j.title,
  location: j.location,
  remote: j.remote,
  description: j.description,
  url: j.applyUrl,
});

async function upsertJob(companyId: string, j: NormalizedJob) {
  const v = jobValues(companyId, j);
  const [row] = await db()
    .insert(jobs)
    .values(v)
    .onConflictDoUpdate({ target: [jobs.companyId, jobs.externalId], set: { ...v, closedAt: null, updatedAt: new Date() } })
    .returning({ id: jobs.id, inserted: sql<boolean>`(xmax = 0)` });
  return row;
}

export async function ingestCompany(companyId: string, fetchFn: FetchFn = fetch): Promise<{ added: number; closed: number }> {
  const [co] = await db().select().from(companies).where(eq(companies.id, companyId));
  if (!co) throw new Error(`unknown company ${companyId}`);
  const feed = await fetchFeed(co.atsKind, co.boardSlug, fetchFn);
  let added = 0;
  for (const j of feed) if ((await upsertJob(companyId, j)).inserted) added++;
  const open = and(eq(jobs.companyId, companyId), isNull(jobs.closedAt));
  // An empty feed is more likely a glitch than a mass closure: never close anything from it.
  if (!feed.length) {
    await db().update(companies).set({ lastFetchedAt: new Date() }).where(eq(companies.id, companyId));
    return { added: 0, closed: 0 };
  }
  const closedRows = await db()
    .update(jobs)
    .set({ closedAt: new Date() })
    .where(and(open, notInArray(jobs.externalId, feed.map((j) => j.externalId))))
    .returning({ id: jobs.id });
  await db().update(companies).set({ lastFetchedAt: new Date() }).where(eq(companies.id, companyId));
  return { added, closed: closedRows.length };
}

export async function addJobFromUrl(
  url: string,
  fetchFn: FetchFn = fetch,
): Promise<{ jobId: string } | { error: "unsupported" | "not_found" }> {
  const p = parseJobUrl(url);
  if (!p) return { error: "unsupported" };
  let feed: NormalizedJob[];
  try {
    feed = await fetchFeed(p.kind, p.slug, fetchFn);
  } catch {
    return { error: "not_found" };
  }
  const job = feed.find((j) => j.externalId === p.externalId);
  if (!job) return { error: "not_found" };
  // Board names are unique ignoring case (a pasted "Acme" is the feed's "acme"), so the job and its application are too.
  const find = async () =>
    (await db()
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.atsKind, p.kind), sql`lower(${companies.boardSlug}) = lower(${p.slug})`)))[0];
  const co =
    (await find()) ??
    (await db().insert(companies).values({ name: p.slug, atsKind: p.kind, boardSlug: p.slug }).onConflictDoNothing().returning({ id: companies.id }))[0] ??
    (await find()); // a concurrent insert won
  return { jobId: (await upsertJob(co!.id, job)).id };
}

/** Idempotent: existing (kind, slug) rows are left alone. */
export async function seedCompanies(): Promise<void> {
  const list: { name: string; kind: "greenhouse" | "lever" | "ashby"; slug: string }[] = JSON.parse(
    readFileSync(`${import.meta.dirname}/../seed/companies.json`, "utf8"),
  );
  await db()
    .insert(companies)
    .values(list.map((c) => ({ name: c.name, atsKind: c.kind, boardSlug: c.slug })))
    .onConflictDoNothing();
}
