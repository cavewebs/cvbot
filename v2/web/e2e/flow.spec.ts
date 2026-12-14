import { expect, test } from "@playwright/test";
import { eq, sql } from "drizzle-orm";
import { BASE, TEST_DB } from "./env.ts";

process.env.DATABASE_URL = TEST_DB;
const { applications, closeDb, companies, db, jobs, matches, users } = await import("@cvbot/db");

const CONSENT =
  "Auto-apply will send applications in your name, with your tailored CV and answers, without showing you each one first. You'll get a daily email of everything sent. You can switch to reviewing each application at any time.";
const CV_FILE = `${import.meta.dirname}/../../worker/test/fixtures/cv/sample.pdf`;

test.afterAll(closeDb);

test("sign in, set up, prepare a match, review it, approve it, see it queued", async ({ page }) => {
  // Nothing outside the app is contacted: any other request is recorded and refused.
  const outside: string[] = [];
  await page.route((u) => !u.href.startsWith(BASE), (r) => { outside.push(r.request().url()); return r.abort(); });

  await page.goto("/signin");
  await page.getByLabel("Test email").fill("e2e@example.test");
  await page.getByRole("button", { name: "Sign in for tests" }).click();
  await expect(page).toHaveURL(/\/setup\/cv$/);

  await page.getByLabel(/CV file/).setInputFiles(CV_FILE);
  await page.getByRole("button", { name: "Upload and read my CV" }).click();
  await expect(page).toHaveURL(/\/setup\/profile$/);
  await expect(page.getByLabel("Full name")).toHaveValue("E2E Tester"); // the fake LLM's extraction
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page).toHaveURL(/\/setup\/preferences$/);
  await page.getByLabel(/Job titles or keywords/).fill("engineer");
  await page.getByRole("button", { name: "Save preferences" }).click();

  await expect(page).toHaveURL(/\/setup\/answers$/);
  await page.getByRole("button", { name: "Save answers" }).click();

  await expect(page).toHaveURL(/\/setup\/mode$/);
  await expect(page.getByText(CONSENT, { exact: true })).toBeVisible();
  await page.getByLabel(/Review each/).check();
  await page.getByRole("button", { name: "Save and see matches" }).click();
  await expect(page).toHaveURL(/\/feed$/);

  // Seed what the worker's feed and matcher would have found.
  const [u] = await db().select().from(users).where(eq(users.email, "e2e@example.test"));
  const [co] = await db().insert(companies).values({ name: "Initech", atsKind: "greenhouse", boardSlug: "initech" }).returning();
  const [job] = await db()
    .insert(jobs)
    .values({ companyId: co.id, externalId: "1", title: "Backend Engineer", url: "https://boards.greenhouse.io/initech/jobs/1" })
    .returning();
  await db().insert(matches).values({ userId: u.id, jobId: job.id, score: 88, reason: "Strong API experience." });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Backend Engineer" })).toBeVisible();
  await page.getByRole("button", { name: "Prepare application" }).click();
  await expect(page).toHaveURL(/\/applications\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Preparing")).toBeVisible();
  const appId = page.url().split("/").pop()!;

  // Play the worker's prepare step (it opens the employer's form, which a test never does).
  await db()
    .update(applications)
    .set({
      status: "ready_for_review",
      preparedAt: sql`now()`,
      cvPdfKey: "cv/e2e.pdf",
      formSpec: { fields: [{ id: "q1", label: "Why Initech?", type: "textarea", required: true }], hasCoverLetter: true, hash: "h" },
      content: {
        cvText: "Engineer who builds reliable, fast web services.\n\nEXPERIENCE\nEngineer | Acme Corp | 2019 - Present\n- Built fast APIs\n- Ran on-call",
        coverLetter: "Dear Initech, I would like to join.",
        answers: { q1: "Your APIs." },
      },
    })
    .where(eq(applications.id, appId));

  await page.goto(`/review/${appId}`);
  await expect(page.locator(".diff ins").first()).toBeVisible(); // word diff against the original summary/bullets
  await expect(page.locator(".diff ins", { hasText: "fast" }).first()).toBeVisible();
  await page.getByLabel("Cover letter").fill("Dear Initech, my own words.");
  await page.getByLabel("Why Initech?").fill("Your APIs are great.");
  await page.getByRole("button", { name: "Approve and send" }).click();

  await expect(page).toHaveURL(/\/applications$/);
  const row = page.getByRole("row", { name: /Backend Engineer/ });
  await expect(row).toContainText("Initech");
  await expect(row).toContainText("Queued to send");
  const [app] = await db().select().from(applications).where(eq(applications.id, appId));
  expect(app.status).toBe("queued");
  expect(app.content).toMatchObject({ coverLetter: "Dear Initech, my own words.", answers: { q1: "Your APIs are great." } });

  expect(outside).toEqual([]);
});
