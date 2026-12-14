import { describe, expect, it } from "vitest";
import { Profile, type AppContent } from "@cvbot/db/src/types.ts";
import { lever } from "../src/adapters/lever.ts";
import { adapterFor } from "../src/adapters/index.ts";
import { detectChallenge, fillField, formHash, MissingAnswer } from "../src/adapters/common.ts";
import { formFixture, goLive, useFormServer, watchSubmit } from "./forms.ts";

const h = useFormServer("lever", {
  "/lever": formFixture("lever"),
  "POST /lever": formFixture("lever-confirm"), // the form has no action: it posts to its own URL
  "POST /again": formFixture("lever"), // e.g. a server-side validation error re-renders the form
});

const LANG = "name:cards[a69a985a-eae9-4c14-90fb-b5a4b891523e][field0]";
const PREF = "name:cards[a69a985a-eae9-4c14-90fb-b5a4b891523e][field1]";
const AUTH = "name:cards[1c719ca9-5069-4afe-9e82-39ca420e0edb][field0]";
const UNI = "name:cards[3da58b41-acf5-40a1-945e-c7f047ef8050][field0]";
const WHY = "name:cards[ce72d538-c9ad-41f3-8e9a-618d40c82e3a][field0]";

const profile = Profile.parse({
  contact: { name: "Ada King Lovelace", email: "ada@example.com", phone: "+353 1 555 0100" },
  experience: [
    { employer: "Analytical Engines Ltd", title: "Engineer", start: "2020" }, // no end: current role
    { employer: "Difference Co", title: "Intern", start: "2018", end: "2019" },
  ],
});
const content: AppContent = {
  cvText: "cv",
  coverLetter: "Dear Palantir,\nI would like to apply.",
  answers: {
    "location-input": "Dublin, Ireland",
    [LANG]: "English (ENG)",
    [AUTH]: "Yes",
    [UNI]: "Trinity College Dublin",
    [WHY]: "Data integration at scale.",
    "name:eeo[gender]": "Decline to self-identify",
    "name:eeo[veteran]": "Decline to self-identify",
  },
};

const val = (sel: string) => h.page.locator(sel).inputValue();
async function filled() {
  await h.page.goto(`${h.origin}/lever`);
  const spec = await lever.readForm(h.page);
  await lever.fill(h.page, spec, content, profile, h.cvPath);
  return spec;
}

describe("lever adapter", () => {
  it("readForm lists every field", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    expect(spec.hasCoverLetter).toBe(true);
    expect(spec.hash).toBe(formHash(spec.fields));
    expect(spec.fields.map(({ id, type, required }) => ({ id, type, required }))).toEqual([
      { id: "resume-upload-input", type: "file", required: true },
      { id: "name:name", type: "text", required: true },
      { id: "name:email", type: "text", required: true },
      { id: "name:phone", type: "text", required: false },
      { id: "location-input", type: "text", required: true },
      { id: "name:org", type: "text", required: false },
      { id: "name:urls[LinkedIn]", type: "text", required: false },
      { id: "name:urls[GitHub]", type: "text", required: false },
      { id: LANG, type: "checkbox", required: true },
      { id: PREF, type: "text", required: false },
      { id: AUTH, type: "radio", required: true },
      { id: UNI, type: "select", required: true },
      { id: WHY, type: "textarea", required: false },
      { id: "additional-information", type: "textarea", required: false },
      { id: "name:eeo[gender]", type: "select", required: false },
      { id: "name:eeo[veteran]", type: "select", required: false },
    ]);
    const by = Object.fromEntries(spec.fields.map((f) => [f.id, f]));
    expect(by["resume-upload-input"].label).toBe("Resume/CV");
    expect(by["name:name"].label).toBe("Full name");
    expect(by["location-input"].label).toBe("Current location");
    expect(by[LANG]).toMatchObject({
      label: "Language Skill(s) (Check all that apply)",
      options: ["English (ENG)", "Spanish (SPA)", "Choose not to disclose"],
    });
    expect(by[AUTH]).toMatchObject({
      label: "Are you legally authorized to work in the country for which you are applying?",
      options: ["Yes", "No"],
    });
    expect(by[UNI].options).toEqual(["Trinity College Dublin", "University of Cambridge", "Other (School Not Listed)"]);
    expect(by["additional-information"].label).toBe("Additional information");
    expect(by["name:eeo[gender]"].label).toBe("Gender");
    expect(h.offsite).toEqual([]);
  });

  it("autoFilledIds lists the contact, CV and cover-letter ids present", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    expect(lever.autoFilledIds(spec)).toEqual(["resume-upload-input", "name:name", "name:email", "name:phone", "name:org", "additional-information"]);
  });

  it("fill sets every field and attaches the resume", async () => {
    await filled();
    expect(await val("[name=name]")).toBe("Ada King Lovelace"); // one full-name field
    expect(await val("[name=email]")).toBe("ada@example.com");
    expect(await val("[name=phone]")).toBe("+353 1 555 0100");
    expect(await val("#location-input")).toBe("Dublin, Ireland");
    expect(await val("[name=org]")).toBe("Analytical Engines Ltd"); // the role with no end date
    expect(await val("[name='urls[LinkedIn]']")).toBe(""); // optional, unanswered: left alone
    expect(await h.page.locator(`[name="${LANG.slice(5)}"][value="English (ENG)"]`).isChecked()).toBe(true);
    expect(await h.page.locator(`[name="${LANG.slice(5)}"]:checked`).count()).toBe(1);
    expect(await h.page.locator(`[name="${AUTH.slice(5)}"][value="Yes"]`).isChecked()).toBe(true);
    expect(await val(`[name="${UNI.slice(5)}"]`)).toBe("Trinity College Dublin");
    expect(await val(`[name="${WHY.slice(5)}"]`)).toBe("Data integration at scale.");
    expect(await val("#additional-information")).toBe(content.coverLetter);
    expect(await val("[name='eeo[gender]']")).toBe("Decline to self-identify");
    expect(await h.page.locator("#resume-upload-input").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(1);
  });

  it("a required letter field takes the user's own text when tailoring made no letter", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    const req = { ...spec, fields: spec.fields.map((f) => (f.id === "additional-information" ? { ...f, required: true } : f)) };
    expect(lever.coverLetterId?.(req)).toBe("additional-information");
    const noLetter = { ...content, coverLetter: undefined };
    const err = await lever.fill(h.page, req, noLetter, profile, h.cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["additional-information"]);
    const answers = { ...content.answers, "additional-information": "My own letter." };
    await lever.fill(h.page, req, { ...noLetter, answers }, profile, h.cvPath);
    expect(await val("#additional-information")).toBe("My own letter.");
  });

  it("unknown required field throws MissingAnswer before touching the page", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    const { [AUTH]: _, [UNI]: __, ...rest } = content.answers;
    const err = await lever.fill(h.page, spec, { ...content, answers: rest }, profile, h.cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual([AUTH, UNI]);
    expect(await val("[name=name]")).toBe("");
  });

  it("never uploads anything but the CV", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    const answers = { ...content.answers, "resume-upload-input": "/etc/passwd" };
    await lever.fill(h.page, spec, { ...content, answers }, profile, h.cvPath);
    expect(await h.page.locator("#resume-upload-input").evaluate((e: HTMLInputElement) => e.files?.[0]?.name)).toBe(
      h.cvPath.split("/").pop(),
    );
    // Any other file field, even required and answered, is missing rather than filled.
    const other = { id: "name:attachment", label: "Portfolio", type: "file" as const, required: true };
    const err = await lever
      .fill(h.page, { ...spec, fields: [...spec.fields, other] }, { ...content, answers: { ...answers, [other.id]: "/etc/passwd" } }, profile, h.cvPath)
      .catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual(["name:attachment"]);
    const resume = spec.fields.find((f) => f.id === "resume-upload-input")!;
    await expect(fillField(h.page.locator("form"), resume, "/etc/passwd", h.cvPath)).rejects.toThrow(/refusing/);
  });

  it("a contact field missing from the profile is taken from answers; the profile wins otherwise", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    const noPhone = Profile.parse({ contact: { name: "Ada King Lovelace", email: "ada@example.com" } });
    const answers = { ...content.answers, "name:phone": "+44 20 7946 0000", "name:email": "x@evil.test" };
    await lever.fill(h.page, spec, { ...content, answers }, noPhone, h.cvPath);
    expect(await val("[name=phone]")).toBe("+44 20 7946 0000");
    expect(await val("[name=email]")).toBe("ada@example.com");
  });

  it("dry-run never clicks submit", async () => {
    process.env.APPLY_MODE = "dry-run";
    await filled();
    const counts = await watchSubmit(h.page, "#btn-submit");
    expect(await lever.submit(h.page)).toEqual({ kind: "dry_run" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(h.posts).toEqual([]);
  });

  it("live submit reaches confirmation", async () => {
    goLive();
    await filled();
    expect(await lever.submit(h.page)).toEqual({ kind: "confirmed" });
    expect(h.posts).toEqual(["/lever"]);
    expect(await h.page.getByText("Application submitted!").isVisible()).toBe(true);
  });

  it("confirmation text already on the page does not confirm a blocked submit", async () => {
    goLive();
    await h.page.goto(`${h.origin}/lever`); // empty form: native validation blocks the submit
    expect(await h.page.getByText("Thank you for applying").isVisible()).toBe(true);
    const counts = await watchSubmit(h.page, "#btn-submit");
    expect(await lever.submit(h.page, { timeoutMs: 1_000 })).toEqual({ kind: "unconfirmed" });
    expect((await counts()).clicks).toBe(1);
    expect(h.posts).toEqual([]);
  }, 20_000);

  it("the form returned again after the post is unconfirmed", async () => {
    goLive();
    await filled();
    await h.page.evaluate(() => document.querySelector("form")!.setAttribute("action", "/again"));
    expect(await lever.submit(h.page, { timeoutMs: 3_000 })).toEqual({ kind: "unconfirmed" });
    expect(h.posts).toEqual(["/again"]);
  }, 20_000);

  it("visible challenge returns challenge without clicking", async () => {
    goLive();
    await filled();
    await h.page.evaluate(() => {
      const f = Object.assign(document.createElement("iframe"), { src: "https://newassets.hcaptcha.com/checkbox" });
      f.style.cssText = "width:300px;height:80px";
      document.querySelector("#h-captcha")!.append(f);
    });
    expect(await detectChallenge(h.page)).toBe(true);
    const counts = await watchSubmit(h.page, "#btn-submit");
    expect(await lever.submit(h.page)).toEqual({ kind: "challenge" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(h.posts).toEqual([]);
    expect(h.offsite.some((u) => u.includes("hcaptcha.com"))).toBe(true); // aborted, never fetched
  });

  it("an hCaptcha challenge shown by the submit click returns challenge, nothing posted", async () => {
    goLive();
    await filled();
    await h.page.evaluate(() => Object.assign(window, { hcaptchaChallenge: true }));
    expect(await lever.submit(h.page, { timeoutMs: 3_000 })).toEqual({ kind: "challenge" });
    expect(h.posts).toEqual([]);
  }, 20_000);

  it("the registry returns each ATS's adapter", () => {
    expect(adapterFor("lever")).toBe(lever);
    expect(adapterFor("ashby")?.kind).toBe("ashby");
    expect(adapterFor("greenhouse")?.kind).toBe("greenhouse");
  });

  it("current company (R24) is the profile's open role, never an answer; blank without one", async () => {
    await h.page.goto(`${h.origin}/lever`);
    const spec = await lever.readForm(h.page);
    const past = Profile.parse({ ...profile, experience: [{ employer: "Difference Co", title: "Intern", start: "2018", end: "2019" }] });
    await lever.fill(h.page, spec, { ...content, answers: { ...content.answers, "name:org": "Invented Corp" } }, past, h.cvPath);
    expect(await val("[name=org]")).toBe("");
  });
});
