import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { applications, companies, db, jobs, matches, preferences, profiles } from "@cvbot/db";

// Reads for pages. Callers pass the session user's id (from requireUserId); every query is scoped by it (R27).

export async function getProfile(userId: string) {
  const [p] = await db().select().from(profiles).where(eq(profiles.userId, userId));
  return p ?? null;
}

export async function getPreferences(userId: string) {
  const [p] = await db().select().from(preferences).where(eq(preferences.userId, userId));
  return p ?? null;
}

export async function getApplication(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await db()
    .select({ app: applications, title: jobs.title, company: companies.name })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(applications.id, id), eq(applications.userId, userId)));
  return row ?? null;
}

export function listApplications(userId: string, statuses?: (typeof applications.$inferSelect)["status"][]) {
  return db()
    .select({ id: applications.id, status: applications.status, outcome: applications.outcome, createdAt: applications.createdAt, submittedAt: applications.submittedAt, title: jobs.title, company: companies.name })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(applications.userId, userId), statuses ? inArray(applications.status, statuses) : undefined))
    .orderBy(desc(applications.createdAt));
}

export function listNewMatches(userId: string) {
  return db()
    .select({ jobId: jobs.id, score: matches.score, reason: matches.reason, title: jobs.title, location: jobs.location, company: companies.name })
    .from(matches)
    .innerJoin(jobs, eq(jobs.id, matches.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(matches.userId, userId), eq(matches.state, "new"), isNull(jobs.closedAt)))
    .orderBy(desc(matches.score))
    .limit(100);
}

export async function getJob(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [j] = await db()
    .select({ id: jobs.id, title: jobs.title, company: companies.name, location: jobs.location })
    .from(jobs)
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(eq(jobs.id, id));
  return j ?? null;
}
