import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "./client.ts";
import { applications, matches, preferences, type Application, type ApplicationStatus } from "./schema.ts";

const LEASE_MS = 15 * 60_000;

/** Takes one row in the given statuses and leases it; a row stays claimed for 15 minutes unless a transition releases it. */
export async function claimNext(statuses: ApplicationStatus[]): Promise<Application | null> {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          inArray(applications.status, statuses),
          or(isNull(applications.claimedAt), lt(applications.claimedAt, new Date(Date.now() - LEASE_MS))),
        ),
      )
      .orderBy(applications.createdAt)
      .limit(1)
      .for("update", { skipLocked: true });
    if (!row) return null;
    const [claimed] = await tx
      .update(applications)
      .set({ claimedAt: new Date() })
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
  patch: Partial<Application> = {},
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

/** Inserts a `preparing` application. Null on duplicate (user, job), missing preferences, or cap reached. */
export async function startApplication(userId: string, jobId: string): Promise<string | null> {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const [prefs] = await tx.select({ cap: preferences.dailyCap }).from(preferences).where(eq(preferences.userId, userId));
    if (!prefs || (await countToday(tx, userId)) >= prefs.cap) return null;
    // Same outcome as catching 23505, without aborting the transaction.
    const [app] = await tx
      .insert(applications)
      .values({ userId, jobId })
      .onConflictDoNothing({ target: [applications.userId, applications.jobId] })
      .returning({ id: applications.id });
    if (!app) return null;
    await tx.update(matches).set({ state: "applied" }).where(and(eq(matches.userId, userId), eq(matches.jobId, jobId)));
    return app.id;
  });
}

export async function expireStale(): Promise<void> {
  const now = new Date();
  const expire = (status: ApplicationStatus, col: typeof applications.tapExpiresAt, reason: string) =>
    db()
      .update(applications)
      .set({ status: "skipped", reason, claimedAt: null })
      .where(and(eq(applications.status, status), lt(col, now)));
  await expire("needs_input", applications.inputExpiresAt, "input-expired");
  await expire("needs_tap", applications.tapExpiresAt, "tap-expired");
}
