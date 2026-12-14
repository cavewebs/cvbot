import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { Profile, type AppContent } from "@cvbot/db/src/types.ts";
import { greenhouse } from "../src/adapters/greenhouse.ts";
import { detectChallenge, detectClosed, fillField, formHash, MissingAnswer, submitForm } from "../src/adapters/common.ts";
import type { Locator } from "playwright";

const html = (f: string) => readFileSync(`${import.meta.dirname}/fixtures/forms/${f}.html`, "utf8");
const pages: Record<string, [number, string]> = {
  "/greenhouse": [200, html("greenhouse")],
  "/greenhouse-captcha": [200, html("greenhouse-captcha")],
  "/confirm": [200, html("greenhouse-confirm")],
  "/closed": [200, "<html><body><h1>Sorry, but this job is no longer open.</h1></body></html>"],
  "/elsewhere": [200, "<html><body><p>Something happened.</p></body></html>"],
  "/again": [200, html("greenhouse")], // e.g. a server-side validation error re-renders the form
  // The confirmation, with a (blocked, offsite) reCAPTCHA frame still showing beside it.
  "/confirm-captcha": [200, html("greenhouse-confirm").replace("</main>", '<iframe src="https://www.google.com/recaptcha/api2/anchor?k=x" width="300" height="80"></iframe></main>')],
};

let server: Server;
let origin: string;
let browser: Browser;
let ctx: BrowserContext;
let page: Page;
let offsite: string[] = [];
let posts: string[] = [];
const cvPath = join(tmpdir(), `cvbot-gh-test-${process.pid}.pdf`);
const env = { NODE_ENV: process.env.NODE_ENV, APPLY_MODE: process.env.APPLY_MODE };
const goLive = () => Object.assign(process.env, { NODE_ENV: "production", APPLY_MODE: "live" });

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.method === "POST") posts.push(req.url ?? "");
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
  offsite = [];
  posts = [];
  ctx = await browser.newContext();
  // No network beyond the local fixture server.
  await ctx.route("**/*", (r) =>
    r.request().url().startsWith(origin) ? r.continue() : (offsite.push(r.request().url()), r.abort()),
  );
  page = await ctx.newPage();
});
afterEach(async () => {
  await ctx.close();
  for (const [k, v] of Object.entries(env)) v === undefined ? delete process.env[k] : (process.env[k] = v);
});

const profile = Profile.parse({ contact: { name: "Ada King Lovelace", email: "ada@example.com", phone: "+353 1 555 0100" } });
const content: AppContent = {
  cvText: "cv",
  coverLetter: "Dear Stripe,\nI would like to apply.",
  answers: {
    question_70262900: "Ireland",
    question_70262903: "No",
    question_70262902: "Yes",
    question_70262906: "Analytical Engines Ltd",
    question_70262910: "Payments infrastructure is fun.",
    gender: "Decline To Self Identify",
    demographic_question_4019: "I don't wish to answer",
    data_compliance_gdpr: "I agree to the privacy notice", // ticked by the user, never by tailoring (R19)
  },
};

/** Counts submit-button clicks and form submit events inside the page. */
async function watchSubmit() {
  await page.evaluate(() => {
    const w = window as unknown as { clicks: number; submits: number };
    w.clicks = w.submits = 0;
    document.querySelector("button[type=submit]")!.addEventListener("click", () => w.clicks++);
    document.querySelector("form")!.addEventListener("submit", () => w.submits++);
  });
  return () => page.evaluate(() => {
    const w = window as unknown as { clicks: number; submits: number };
    return { clicks: w.clicks, submits: w.submits };
  });
}

async function filled() {
  await page.goto(`${origin}/greenhouse`);
  const spec = await greenhouse.readForm(page);
  await greenhouse.fill(page, spec, content, profile, cvPath);
  return spec;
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
      { id: "cover_letter", type: "file", required: false },
      { id: "cover_letter_text", type: "textarea", required: false },
      { id: "question_70262900", type: "select", required: true },
      { id: "question_70262903", type: "select", required: true },
      { id: "question_70262902", type: "select", required: true },
      { id: "question_70262906", type: "text", required: true },
      { id: "question_70262910", type: "textarea", required: true },
      { id: "question_70262911", type: "text", required: false },
      { id: "gender", type: "select", required: false },
      { id: "demographic_question_4019", type: "radio", required: false },
      { id: "data_compliance_gdpr", type: "checkbox", required: true },
    ]);
    const byId = Object.fromEntries(spec.fields.map((f) => [f.id, f]));
    expect(byId.first_name.label).toBe("First Name");
    expect(byId.resume.label).toBe("Resume/CV");
    expect(byId.question_70262900.options).toEqual(["Ireland", "United Kingdom", "United States"]);
    expect(byId.question_70262902).toMatchObject({
      label: "Are you authorized to work in the location(s) you selected?",
      options: ["Yes", "No"],
    });
    expect(byId.demographic_question_4019).toMatchObject({
      label: "Are you a protected veteran?",
      options: ["I am a protected veteran", "I am not a protected veteran", "I don't wish to answer"],
    });
    expect(byId.data_compliance_gdpr.options).toEqual(["I agree to the privacy notice"]);
    expect(await page.locator("[role=listbox]").isVisible()).toBe(false); // menu closed again
    expect(offsite).toEqual([]);
  });

  it("autoFilledIds lists the contact, CV and cover-letter ids present", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    expect(greenhouse.autoFilledIds(spec)).toEqual(["first_name", "last_name", "email", "phone", "resume", "cover_letter_text"]);
    expect(greenhouse.autoFilledIds({ ...spec, fields: spec.fields.filter((f) => f.id !== "phone") })).not.toContain("phone");
  });

  it("fill sets every field and attaches the resume", async () => {
    await filled();
    const val = (id: string) => page.locator(`[id="${id}"]`).inputValue();
    expect(await val("first_name")).toBe("Ada");
    expect(await val("last_name")).toBe("King Lovelace");
    expect(await val("email")).toBe("ada@example.com");
    expect(await val("phone")).toBe("+353 1 555 0100");
    expect(await val("cover_letter_text")).toBe(content.coverLetter);
    expect(await val("question_70262900")).toBe("1"); // option value of "Ireland"
    expect(await val("question_70262903")).toBe("0");
    expect(await page.locator("input[name='job_application[answers_attributes][5][boolean_value]']").inputValue()).toBe("Yes");
    expect(await val("question_70262906")).toBe("Analytical Engines Ltd");
    expect(await val("question_70262910")).toBe("Payments infrastructure is fun.");
    expect(await val("question_70262911")).toBe(""); // optional, unanswered: left alone
    expect(await val("gender")).toBe("3");
    expect(await page.locator("#demographic_question_4019 input[value='13']").isChecked()).toBe(true);
    expect(await page.locator("#data_compliance_gdpr input").isChecked()).toBe(true);
    expect(await page.locator("#resume").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(1);
    expect(await page.locator("#cover_letter").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(0);
  });

  it("a required letter field takes the user's own text when tailoring made no letter", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    const req = { ...spec, fields: spec.fields.map((f) => (f.id === "cover_letter_text" ? { ...f, required: true } : f)) };
    expect(greenhouse.coverLetterId?.(req)).toBe("cover_letter_text");
    const noLetter = { ...content, coverLetter: undefined };
    const err = await greenhouse.fill(page, req, noLetter, profile, cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["cover_letter_text"]);
    const answers = { ...content.answers, cover_letter_text: "My own letter." };
    await greenhouse.fill(page, req, { ...noLetter, answers }, profile, cvPath);
    expect(await page.locator("#cover_letter_text").inputValue()).toBe("My own letter.");
  });

  it("combobox: typed text is discarded; fill picks the option", async () => {
    await page.goto(`${origin}/greenhouse`);
    const hidden = page.locator("input[name='job_application[answers_attributes][5][boolean_value]']");
    await page.locator("#question_70262902").fill("Yes");
    await page.locator("#first_name").click(); // blur
    expect(await hidden.inputValue()).toBe("");
    const spec = await greenhouse.readForm(page);
    const f = spec.fields.find((x) => x.id === "question_70262902")!;
    await fillField(page.locator("form"), f, "No", cvPath);
    expect(await hidden.inputValue()).toBe("No");
    await expect(fillField(page.locator("form"), f, "Maybe", cvPath)).rejects.toThrow(/no option/);
    expect(await hidden.inputValue()).toBe("No");
  });

  it("unknown required field throws MissingAnswer listing the ids", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    const { question_70262910: _, question_70262906: __, ...rest } = content.answers;
    const err = await greenhouse.fill(page, spec, { ...content, answers: rest }, profile, cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["question_70262906", "question_70262910"]);
  });

  it("never uploads anything but the CV", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    const answers = { ...content.answers, cover_letter: "/etc/passwd", resume: "/etc/passwd" };
    await greenhouse.fill(page, spec, { ...content, answers }, profile, cvPath);
    expect(await page.locator("#cover_letter").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(0);
    expect(await page.locator("#resume").evaluate((e: HTMLInputElement) => e.files?.[0]?.name)).toBe(cvPath.split("/").pop());
    // A required non-CV file field stays missing even with an answer.
    const req = { ...spec, fields: spec.fields.map((f) => (f.id === "cover_letter" ? { ...f, required: true } : f)) };
    const err = await greenhouse.fill(page, req, { ...content, answers }, profile, cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["cover_letter"]);
    const cover = spec.fields.find((f) => f.id === "cover_letter")!;
    await expect(fillField(page.locator("form"), cover, "/etc/passwd", cvPath)).rejects.toThrow(/refusing/);
    expect(await page.locator("#cover_letter").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(0);
  });

  it("a contact field missing from the profile is taken from answers", async () => {
    await page.goto(`${origin}/greenhouse`);
    const spec = await greenhouse.readForm(page);
    const noPhone = Profile.parse({ contact: { name: "Ada King Lovelace", email: "ada@example.com" } });
    const err = await greenhouse.fill(page, spec, content, noPhone, cvPath).catch((e) => e);
    expect(err.fieldIds).toEqual(["phone"]);
    await greenhouse.fill(page, spec, { ...content, answers: { ...content.answers, phone: "+44 20 7946 0000" } }, noPhone, cvPath);
    expect(await page.locator("#phone").inputValue()).toBe("+44 20 7946 0000");
    // The profile wins when it has the value.
    await greenhouse.fill(page, spec, { ...content, answers: { ...content.answers, email: "x@evil.test" } }, profile, cvPath);
    expect(await page.locator("#email").inputValue()).toBe("ada@example.com");
  });

  it("dry-run never clicks submit", async () => {
    process.env.APPLY_MODE = "dry-run";
    await filled();
    const counts = await watchSubmit();
    expect(await greenhouse.submit(page)).toEqual({ kind: "dry_run" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(posts).toEqual([]);
    expect(page.url()).toBe(`${origin}/greenhouse`);
  });

  it("APPLY_MODE=live without NODE_ENV=production stays dry-run", async () => {
    Object.assign(process.env, { NODE_ENV: "test", APPLY_MODE: "live" });
    await filled();
    const counts = await watchSubmit();
    expect(await greenhouse.submit(page)).toEqual({ kind: "dry_run" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(posts).toEqual([]);
  });

  it("live submit reaches confirmation", async () => {
    goLive();
    await filled();
    expect(await greenhouse.submit(page)).toEqual({ kind: "confirmed" });
    expect(page.url()).toBe(`${origin}/confirm`);
    expect(posts).toEqual(["/confirm"]);
  });

  it("confirmation text already on the page does not confirm a blocked submit", async () => {
    goLive();
    await page.goto(`${origin}/greenhouse`); // empty form: native validation blocks the submit
    expect(await page.getByText("your application has been received").isVisible()).toBe(true);
    const counts = await watchSubmit();
    expect(await greenhouse.submit(page, { timeoutMs: 1_000 })).toEqual({ kind: "unconfirmed" });
    expect((await counts()).clicks).toBe(1);
    expect(posts).toEqual([]);
  }, 20_000);

  it("the form returned at a new URL is not confirmed, even with confirmation text in the description", async () => {
    goLive();
    await filled();
    await page.evaluate(() => document.querySelector("form")!.setAttribute("action", "/again"));
    expect(await greenhouse.submit(page, { timeoutMs: 5_000 })).toEqual({ kind: "unconfirmed" });
    expect(posts).toEqual(["/again"]);
    expect(page.url()).toBe(`${origin}/again`);
    expect(await page.getByText("your application has been received").isVisible()).toBe(true);
  }, 20_000);

  it("a confirmation with a challenge frame beside it is confirmed, never a challenge (no second send)", async () => {
    goLive();
    await filled();
    await page.evaluate(() => document.querySelector("form")!.setAttribute("action", "/confirm-captcha"));
    expect(await greenhouse.submit(page, { timeoutMs: 5_000 })).toEqual({ kind: "confirmed" });
    expect(await detectChallenge(page)).toBe(true);
    expect(posts).toEqual(["/confirm-captcha"]);
  }, 20_000);

  it("a post-click page with neither marker is unconfirmed", async () => {
    goLive();
    await filled();
    await page.evaluate(() => document.querySelector("form")!.setAttribute("action", "/elsewhere"));
    expect(await greenhouse.submit(page, { timeoutMs: 5_000 })).toEqual({ kind: "unconfirmed" });
    expect(posts).toEqual(["/elsewhere"]);
  }, 20_000);

  it("a real click that throws (e.g. a navigation timeout after it fired) is unconfirmed, never error", async () => {
    goLive();
    await filled();
    const real = page.locator("button[type=submit]").first();
    const clicks: unknown[] = [];
    const button = {
      click: async (o?: { trial?: boolean }) => {
        clicks.push(o);
        if (o?.trial) return real.click(o); // actionability check passes
        throw new Error("Timeout 10000ms exceeded while waiting for navigation"); // the click already happened
      },
    } as unknown as Locator;
    const form = page.locator("form#application-form, form:has(#first_name)").first();
    expect(await submitForm(page, form, button, /thank you for applying/i, { timeoutMs: 500 })).toEqual({ kind: "unconfirmed" });
    expect(clicks).toHaveLength(2);
  }, 20_000);

  it("a button that is not actionable is error, without a click", async () => {
    goLive();
    await filled();
    await page.evaluate(() => document.querySelector("button[type=submit]")!.setAttribute("disabled", ""));
    const counts = await watchSubmit();
    const form = page.locator("form#application-form, form:has(#first_name)").first();
    const r = await submitForm(page, form, page.locator("button[type=submit]").first(), /thank you/i, { timeoutMs: 500 });
    expect(r.kind).toBe("error");
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
  }, 20_000);

  it("visible challenge returns challenge without clicking", async () => {
    goLive();
    await page.goto(`${origin}/greenhouse-captcha`);
    expect(await detectChallenge(page)).toBe(true);
    const counts = await watchSubmit();
    expect(await greenhouse.submit(page)).toEqual({ kind: "challenge" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(posts).toEqual([]);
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

  it("readFields skips hidden non-file inputs", async () => {
    await page.goto(`${origin}/greenhouse`);
    await page.evaluate(() => {
      const i = Object.assign(document.createElement("input"), { id: "honeypot", type: "text" });
      i.style.display = "none";
      document.querySelector("form")!.append(i);
    });
    const ids = (await greenhouse.readForm(page)).fields.map((f) => f.id);
    expect(ids).not.toContain("honeypot");
    expect(ids).toContain("resume");
  });

  it("readFields keys no field by name and skips aria-hidden inputs (Greenhouse)", async () => {
    await page.goto(`${origin}/greenhouse`);
    await page.evaluate(() => {
      const form = document.querySelector("form")!;
      form.append(Object.assign(document.createElement("input"), { name: "react-select-ghost", required: true }));
      const hid = Object.assign(document.createElement("input"), { id: "aria_ghost", required: true });
      hid.setAttribute("aria-hidden", "true");
      form.append(hid);
    });
    const ids = (await greenhouse.readForm(page)).fields.map((f) => f.id);
    expect(ids.filter((i) => i.includes("ghost"))).toEqual([]);
  });

  it("formHash ignores order and labels but not type or required", () => {
    const a = { id: "a", label: "A", type: "text" as const, required: true };
    const b = { id: "b", label: "B", type: "select" as const, required: false, options: ["x"] };
    expect(formHash([a, b])).toBe(formHash([b, { ...a, label: "changed" }]));
    expect(formHash([a, b])).not.toBe(formHash([a, { ...b, required: true }]));
    expect(formHash([a])).toMatch(/^[0-9a-f]{64}$/);
  });
});
