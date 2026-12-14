import { expect, test } from "vitest";
import { db } from "../src/client.ts";
import { applications, companies, jobs, matches, users } from "../src/schema.ts";

async function seed() {
  const [user] = await db().insert(users).values({ email: "a@example.com" }).returning();
  const [company] = await db()
    .insert(companies)
    .values({ name: "Acme", atsKind: "greenhouse", boardSlug: "acme" })
    .returning();
  const [job] = await db()
    .insert(jobs)
    .values({ companyId: company!.id, externalId: "1", title: "Dev", url: "https://x/1" })
    .returning();
  return { user: user!, company: company!, job: job! };
}

async function pgCode(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    return err.code ?? err.cause?.code;
  }
}

test("duplicate application for same user and job is rejected", async () => {
  const { user, job } = await seed();
  const row = { userId: user.id, jobId: job.id };
  await db().insert(applications).values(row);
  expect(await pgCode(db().insert(applications).values(row))).toBe("23505");
});

test("duplicate job for same company and external id is rejected", async () => {
  const { company } = await seed();
  const dup = { companyId: company.id, externalId: "1", title: "Dev 2", url: "https://x/2" };
  expect(await pgCode(db().insert(jobs).values(dup))).toBe("23505");
});

test("duplicate match for same user and job is rejected", async () => {
  const { user, job } = await seed();
  const row = { userId: user.id, jobId: job.id, score: 80 };
  await db().insert(matches).values(row);
  expect(await pgCode(db().insert(matches).values(row))).toBe("23505");
});

test("duplicate company for same ats and board is rejected", async () => {
  const { company } = await seed();
  const dup = { name: "Acme 2", atsKind: company.atsKind, boardSlug: company.boardSlug };
  expect(await pgCode(db().insert(companies).values(dup))).toBe("23505");
});
