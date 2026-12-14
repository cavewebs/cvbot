import { and, desc, eq, isNull, notExists, notInArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { companies, db, jobs, matches, preferences, profiles } from "@cvbot/db";
import { LlmParseError, LlmRefusal, structured } from "./llm.ts";

export type Job = typeof jobs.$inferSelect;

const Score = z.object({ score: z.number().int().min(0).max(100), reason: z.string().max(200) });
const contains = (col: SQL | unknown, s: string) => sql`position(lower(${s}) in lower(${col})) > 0`;

/** Open jobs the user has no match for yet, narrowed by their preferences, newest first. */
export async function candidateJobs(userId: string, limit: number): Promise<Job[]> {
  const [p] = await db().select().from(preferences).where(eq(preferences.userId, userId));
  if (!p) return [];
  const where: (SQL | undefined)[] = [
    isNull(jobs.closedAt),
    notExists(db().select({ x: sql`1` }).from(matches).where(and(eq(matches.jobId, jobs.id), eq(matches.userId, userId)))),
  ];
  if (p.keywords.length) where.push(or(...p.keywords.map((k) => contains(jobs.title, k))));
  if (p.locations.length || p.remoteOk) {
    where.push(or(...p.locations.map((l) => contains(jobs.location, l)), p.remoteOk ? eq(jobs.remote, true) : undefined));
  }
  if (p.excludedCompanies.length) {
    where.push(notInArray(sql`lower(${companies.name})`, p.excludedCompanies.map((c) => c.toLowerCase())));
  }
  const rows = await db()
    .select({ job: jobs })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(...where))
    .orderBy(desc(sql`coalesce(${jobs.postedAt}, ${jobs.createdAt})`), desc(jobs.createdAt))
    .limit(limit);
  return rows.map((r) => r.job);
}

const SYSTEM =
  "You score how well a job fits a candidate. Score 0-100 (100 = ideal fit) from the candidate's profile alone; " +
  "do not assume skills or experience that are not in it. Reply with the score and a one-sentence reason.";

/** Scores up to perRun new candidates with one LLM call each; returns how many matches were inserted. */
export async function scoreNewMatches(userId: string, perRun = 40): Promise<number> {
  const [prof] = await db().select().from(profiles).where(eq(profiles.userId, userId));
  if (!prof) return 0;
  const profileJson = JSON.stringify(prof.data);
  const cands = await candidateJobs(userId, perRun);
  const inserted = await Promise.all(
    cands.map(async (j) => {
      let r;
      try {
        r = await structured({
          model: "fast",
          effort: "low",
          system: SYSTEM,
          user: `Profile:\n${profileJson}\n\nJob: ${j.title}\nLocation: ${j.location ?? "n/a"}\n\n${(j.description ?? "").slice(0, 8000)}`,
          schema: Score,
        });
      } catch (e) {
        if (e instanceof LlmRefusal || e instanceof LlmParseError) return 0; // skip this job only
        throw e;
      }
      const rows = await db()
        .insert(matches)
        .values({ userId, jobId: j.id, score: r.score, reason: r.reason })
        .onConflictDoNothing()
        .returning({ id: matches.id });
      return rows.length;
    }),
  );
  return inserted.reduce((a, b) => a + b, 0);
}
