import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { Profile, type AppContent } from "@cvbot/db/src/types.ts";
import { greenhouse } from "../src/adapters/greenhouse.ts";
import { detectChallenge, detectClosed, formHash, MissingAnswer } from "../src/adapters/common.ts";

const html = (f: string) => readFileSync(`${import.meta.dirname}/fixtures/forms/${f}.html`, "utf8");
const pages: Record<string, [number, string]> = {
  "/greenhouse": [200, html("greenhouse")],
  "/greenhouse-captcha": [200, html("greenhouse-captcha")],
  "/confirm": [200, html("greenhouse-confirm")],
  "/closed": [200, "<html><body><h1>Sorry, but this job is no longer open.</h1></body></html>"],
};

let server: Server;
let origin: string;
let browser: Browser;
let ctx: BrowserContext;
let page: Page;
const offsite: string[] = [];
const cvPath = join(tmpdir(), `cvbot-gh-test-${process.pid}.pdf`);

beforeAll(async () => {
  server = createServer((req, res) => {
    req.resume(); // drain multipart bodies
    req.on("end", () => {
      const [status, body] = pages[req.url ?? ""] ?? [404, "<html><body>Not found</body></html>"];
      res.writeHead(status, { "content-type": "text/html" }).end(body);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch({ headless: true });
  writeFileSync(cvPath, "%PDF-1.4 test cv");
});
afterAll(async () => {
  await browser?.close();
  await new Promise((r) => server?.close(r));
});
beforeEach(async () => {
  ctx = await browser.newContext();
  // No network beyond the local fixture server.
  await ctx.route("**/*", (r) =>
    r.request().url().startsWith(origin) ? r.continue() : (offsite.push(r.request().url()), r.abort()),
  );
  page = await ctx.newPage();
});
afterEach(async () => {
  await ctx.close();
  delete process.env.APPLY_MODE;
});

const profile = Profile.parse({ contact: { name: "Ada King Lovelace", email: "ada@example.com", phone: "+353 1 555 0100" } });
const content: AppContent = {
  cvText: "cv",
  coverLetter: "Dear Stripe,\nI would like to apply.",
  answers: {
    question_70262900: "Ireland",
    question_70262903: "No",
    question_70262906: "Analytical Engines Ltd",
    question_70262910: "Payments infrastructure is fun.",
    gender: "Decline To Self Identify",
    demographic_question_4019: "I don't wish to answer",
  },
};

/** Records clicks on the submit button inside the page. */
async function watchSubmitClicks() {
  await page.evaluate(() => {
    (window as unknown as { clicks: number }).clicks = 0;
    document.querySelector("button[type=submit]")!.addEventListener("click", (e) => {
      (window as unknown as { clicks: number }).clicks++;
      e.preventDefault();
    });
  });
  return () => page.evaluate(() => (window as unknown as { clicks: number }).clicks);
}

describe("greenhouse adapter", () => {
  it("readForm lists every field", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    expect(spec.hasCoverLetter).toBe(true);
    expect(spec.hash).toBe(formHash(spec.fields));
    expect(spec.fields.map(({ id, type, required }) => ({ id, type, required }))).toEqual([
      { id: "first_name", type: "text", required: true },
      { id: "last_name", type: "text", required: true },
      { id: "email", type: "text", required: true },
      { id: "phone", type: "text", required: true },
      { id: "resume", type: "file", required: true },
      { id: "cover_letter_text", type: "textarea", required: false },
      { id: "question_70262900", type: "select", required: true },
      { id: "question_70262903", type: "select", required: true },
      { id: "question_70262906", type: "text", required: true },
      { id: "question_70262910", type: "textarea", required: true },
      { id: "question_70262911", type: "text", required: false },
      { id: "gender", type: "select", required: false },
      { id: "demographic_question_4019", type: "radio", required: false },
    ]);
    const byId = Object.fromEntries(spec.fields.map((f) => [f.id, f]));
    expect(byId.first_name.label).toBe("First Name");
    expect(byId.resume.label).toBe("Resume/CV");
    expect(byId.question_70262900.options).toEqual(["Ireland", "United Kingdom", "United States"]);
    expect(byId.demographic_question_4019).toMatchObject({
      label: "Are you a protected veteran?",
      options: ["I am a protected veteran", "I am not a protected veteran", "I don't wish to answer"],
    });
    expect(offsite).toEqual([]);
  });

  it("fill sets every field and attaches the resume", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    await greenhouse.fill(page, spec, content, profile, cvPath);
    const val = (id: string) => page.locator(`[id="${id}"]`).inputValue();
    expect(await val("first_name")).toBe("Ada");
    expect(await val("last_name")).toBe("King Lovelace");
    expect(await val("email")).toBe("ada@example.com");
    expect(await val("phone")).toBe("+353 1 555 0100");
    expect(await val("cover_letter_text")).toBe(content.coverLetter);
    expect(await val("question_70262900")).toBe("1"); // option value of "Ireland"
    expect(await val("question_70262903")).toBe("0");
    expect(await val("question_70262906")).toBe("Analytical Engines Ltd");
    expect(await val("question_70262910")).toBe("Payments infrastructure is fun.");
    expect(await val("question_70262911")).toBe(""); // optional, unanswered: left alone
    expect(await val("gender")).toBe("3");
    expect(await page.locator("#demographic_question_4019 input[value='13']").isChecked()).toBe(true);
    expect(await page.locator("#resume").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(1);
  });

  it("unknown required field throws MissingAnswer listing the ids", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    const { question_70262910: _, question_70262906: __, ...rest } = content.answers;
    const err = await greenhouse.fill(page, spec, { ...content, answers: rest }, profile, cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["question_70262906", "question_70262910"]);
  });

  it("dry-run never clicks submit", async () => {
    process.env.APPLY_MODE = "dry-run";
    await page.goto(`${origin}/greenhouse`);
    const clicks = await watchSubmitClicks();
    expect(await greenhouse.submit(page)).toEqual({ kind: "dry_run" });
    expect(await clicks()).toBe(0);
    expect(page.url()).toBe(`${origin}/greenhouse`);
  });

  it("live submit reaches confirmation", async () => {
    process.env.APPLY_MODE = "live";
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    await greenhouse.fill(page, spec, content, profile, cvPath);
    expect(await greenhouse.submit(page)).toEqual({ kind: "confirmed" });
    expect(page.url()).toBe(`${origin}/confirm`);
  });

  it("visible challenge returns challenge without clicking", async () => {
    process.env.APPLY_MODE = "live";
    await page.goto(`${origin}/greenhouse-captcha`);
    expect(await detectChallenge(page)).toBe(true);
    const clicks = await watchSubmitClicks();
    expect(await greenhouse.submit(page)).toEqual({ kind: "challenge" });
    expect(await clicks()).toBe(0);
    expect(offsite.some((u) => u.includes("challenges.cloudflare.com"))).toBe(true); // aborted, never fetched
  });

  it("detectChallenge ignores the empty turnstile slot", async () => {
    await page.goto(`${origin}/greenhouse`);
    expect(await detectChallenge(page)).toBe(false);
  });

  it("detectClosed: 404, closed text, absent form", async () => {
    let res = await page.goto(`${origin}/greenhouse`);
    expect(await detectClosed(page, res)).toBe(false);
    res = await page.goto(`${origin}/nope`);
    expect(await detectClosed(page, res)).toBe(true);
    res = await page.goto(`${origin}/closed`);
    expect(await detectClosed(page, res)).toBe(true);
    await page.goto(`${origin}/confirm`);
    expect(await detectClosed(page)).toBe(true); // no application form
  });

  it("formHash ignores order and labels but not type or required", () => {
    const a = { id: "a", label: "A", type: "text" as const, required: true };
    const b = { id: "b", label: "B", type: "select" as const, required: false, options: ["x"] };
    expect(formHash([a, b])).toBe(formHash([b, { ...a, label: "changed" }]));
    expect(formHash([a, b])).not.toBe(formHash([a, { ...b, required: true }]));
    expect(formHash([a])).toMatch(/^[0-9a-f]{64}$/);
  });
});
