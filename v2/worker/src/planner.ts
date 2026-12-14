import { and, desc, eq, gte, isNotNull, isNull, notExists, sql } from "drizzle-orm";
import { applications, appliedToday, db, jobs, matches, preferences, startApplication } from "@cvbot/db";

/** Starts the best unapplied matches for every consenting auto-mode user, up to each user's daily cap. */
export async function planAuto(): Promise<number> {
  const users = await db()
    .select()
    .from(preferences)
    .where(and(eq(preferences.mode, "auto"), isNotNull(preferences.autoConsentAt)));
  let started = 0;
  for (const u of users) {
    try {
    const room = u.dailyCap - (await appliedToday(u.userId));
    if (room <= 0) continue;
    const candidates = await db()
      .select({ jobId: matches.jobId })
      .from(matches)
      .innerJoin(jobs, eq(jobs.id, matches.jobId))
      .where(
        and(
          eq(matches.userId, u.userId),
          eq(matches.state, "new"),
          gte(matches.score, u.minScore),
          isNull(jobs.closedAt),
          notExists(
            db().select({ x: sql`1` }).from(applications).where(and(eq(applications.userId, u.userId), eq(applications.jobId, matches.jobId))),
          ),
        ),
      )
      .orderBy(desc(matches.score))
      .limit(room);
    for (const c of candidates) if (await startApplication(u.userId, c.jobId, "auto")) started++;
    } catch (err) {
      console.error(`planAuto: user ${u.userId} failed`, err); // one bad user must not stop the others
    }
  }
  return started;
}
