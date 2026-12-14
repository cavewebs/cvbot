import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "./client.ts";
import { applications, jobs, matches, preferences, type Application, type ApplicationStatus } from "./schema.ts";

/** Takes one row in the given statuses and leases it; a row stays claimed for 15 minutes unless a transition releases it. */
export async function claimNext(statuses: ApplicationStatus[]): Promise<Application | null> {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          inArray(applications.status, statuses),
          or(isNull(applications.claimedAt), lt(applications.claimedAt, sql`now() - interval '15 minutes'`)),
        ),
      )
      .orderBy(applications.createdAt)
      .limit(1)
      .for("update", { skipLocked: true });
    if (!row) return null;
    const [claimed] = await tx
      .update(applications)
      .set({ claimedAt: sql`now()` })
      .where(eq(applications.id, row.id))
      .returning();
    return claimed;
  });
}

/** Conditional status change; releases the claim so the next stage claims fresh. False if the row was not in `from`. */
export async function transition(
  id: string,
  from: ApplicationStatus[],
  to: ApplicationStatus,
  patch: Partial<Omit<Application, "id" | "userId" | "jobId" | "createdAt">> = {},
): Promise<boolean> {
  const rows = await db()
    .update(applications)
    .set({ ...patch, status: to, claimedAt: null })
    .where(and(eq(applications.id, id), inArray(applications.status, from)))
    .returning({ id: applications.id });
  return rows.length > 0;
}

const utcMidnight = sql`(date_trunc('day', now() at time zone 'utc') at time zone 'utc')`;

type Q = Pick<ReturnType<typeof db>, "select">;
const countToday = async (q: Q, userId: string) => {
  const [r] = await q
    .select({ n: sql<number>`count(*)::int` })
    .from(applications)
    .where(and(eq(applications.userId, userId), sql`${applications.createdAt} >= ${utcMidnight}`, sql`${applications.status} <> 'skipped'`));
  return r.n;
};

export const appliedToday = (userId: string): Promise<number> => countToday(db(), userId);

/**
 * Inserts a `preparing` application. Null on duplicate (user, job), closed job, missing preferences or cap reached.
 * source 'auto' also re-checks mode/consent and that the match is still `new`; 'user' skips those.
 */
export async function startApplication(userId: string, jobId: string, source: "auto" | "user"): Promise<string | null> {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const [job] = await tx.select({ closedAt: jobs.closedAt }).from(jobs).where(eq(jobs.id, jobId));
    if (!job || job.closedAt) return null;
    const [prefs] = await tx.select().from(preferences).where(eq(preferences.userId, userId));
    if (!prefs || (await countToday(tx, userId)) >= prefs.dailyCap) return null;
    if (source === "auto" && (prefs.mode !== "auto" || !prefs.autoConsentAt)) return null;
    const [match] = await tx
      .select({ state: matches.state })
      .from(matches)
      .where(and(eq(matches.userId, userId), eq(matches.jobId, jobId)))
      .for("update");
    if (source === "auto" && match?.state !== "new") return null;
    // Same outcome as catching 23505, without aborting the transaction.
    const [app] = await tx
      .insert(applications)
      .values({ userId, jobId })
      .onConflictDoNothing({ target: [applications.userId, applications.jobId] })
      .returning({ id: applications.id });
    if (!app) return null;
    if (match) await tx.update(matches).set({ state: "applied" }).where(and(eq(matches.userId, userId), eq(matches.jobId, jobId)));
    return app.id;
  });
}

export async function expireStale(): Promise<void> {
  const now = new Date();
  const expire = (status: ApplicationStatus, col: typeof applications.tapExpiresAt, reason: string) =>
    db()
      .update(applications)
      // An expired tap link is dead: its token goes too.
      .set({ status: "skipped", reason, claimedAt: null, ...(status === "needs_tap" && { tapToken: null }) })
      .where(and(eq(applications.status, status), lt(col, now)));
  await expire("needs_input", applications.inputExpiresAt, "input-expired");
  await expire("needs_tap", applications.tapExpiresAt, "tap-expired");
  // R40: every hand-over expires; a review untouched for 7 days is dropped.
  await db()
    .update(applications)
    .set({ status: "skipped", reason: "review-expired", claimedAt: null })
    .where(and(eq(applications.status, "ready_for_review"), lt(applications.updatedAt, sql`now() - interval '7 days'`)));
  // A worker that died mid-submit: the click may have happened, so never re-queue; the user checks with the employer.
  await db()
    .update(applications)
    .set({ status: "failed", reason: "unconfirmed", claimedAt: null })
    .where(and(eq(applications.status, "running"), lt(applications.updatedAt, sql`now() - interval '30 minutes'`)));
}
