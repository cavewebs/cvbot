import { describe, expect, it } from "vitest";
import { Profile, type AppContent } from "@cvbot/db/src/types.ts";
import { ashby } from "../src/adapters/ashby.ts";
import { detectChallenge, detectClosed, fillField, formHash, MissingAnswer } from "../src/adapters/common.ts";
import { isConsentField } from "../src/tailor.ts";
import { waitForForm } from "../src/apply.ts";
import { formFixture, goLive, useFormServer, watchSubmit } from "./forms.ts";

const late = `<html><body><div id=app></div><script>
  setTimeout(() => { document.getElementById("app").innerHTML = '<input type="file" id="_systemfield_resume">'; }, 500);
</script></body></html>`;
const h = useFormServer("ashby", { "/ashby": formFixture("ashby"), "/late": late, "POST /ashby/submit": "{}", "POST /reject": "{}" });

const LINKEDIN = "9b1f6c2e-0d4a-4c51-8f3e-2a7d5b6c1e90";
const AUTH = "3f1c8a4d-7b2e-4e6a-9c0d-5e8f1a2b3c4d";
const BEFORE = "c2d4e6f8-1a3b-4c5d-8e7f-9a0b1c2d3e4f";
const OFFICE = "7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a";
const WHY = "e5f6a7b8-c9d0-4e1f-8a2b-3c4d5e6f7a8b";
const PORTFOLIO = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
const BUTTON = ".ashby-application-form-submit-button";

const profile = Profile.parse({ contact: { name: "Ada King Lovelace", email: "ada@example.com", phone: "+353 1 555 0100" } });
const content: AppContent = {
  cvText: "cv",
  answers: { [AUTH]: "Yes", [BEFORE]: "No", [OFFICE]: "Remote (EMEA)", [WHY]: "Recruiting software done right." },
};

const val = (sel: string) => h.page.locator(sel).inputValue();
const hidden = (id: string) => val(`input[type=hidden][name="${id}"]`);
async function filled() {
  await h.page.goto(`${h.origin}/ashby`);
  const spec = await ashby.readForm(h.page);
  await ashby.fill(h.page, spec, content, profile, h.cvPath);
  return spec;
}

describe("ashby adapter", () => {
  it("readForm lists every field", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const spec = await ashby.readForm(h.page);
    expect(spec.hasCoverLetter).toBe(false);
    expect(spec.hash).toBe(formHash(spec.fields));
    expect(spec.fields.map(({ id, type, required }) => ({ id, type, required }))).toEqual([
      { id: "_systemfield_name", type: "text", required: true },
      { id: "_systemfield_email", type: "text", required: true },
      { id: "_systemfield_resume", type: "file", required: true },
      { id: LINKEDIN, type: "text", required: false },
      { id: AUTH, type: "radio", required: true },
      { id: BEFORE, type: "radio", required: false },
      { id: OFFICE, type: "select", required: true },
      { id: WHY, type: "textarea", required: true },
      { id: PORTFOLIO, type: "file", required: false },
    ]);
    const by = Object.fromEntries(spec.fields.map((f) => [f.id, f]));
    expect(by._systemfield_name.label).toBe("Name");
    expect(by[AUTH]).toMatchObject({ label: "Are you legally authorized to work in Ireland?", options: ["Yes", "No"] });
    expect(by[OFFICE]).toMatchObject({ label: "Which office would you prefer?", options: ["Dublin", "London", "Remote (EMEA)"] });
    expect(await h.page.locator("[role=listbox]").isVisible()).toBe(false); // menu closed again
    expect(h.offsite).toEqual([]);
  });

  it("autoFilledIds lists the contact and CV ids", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    expect(ashby.autoFilledIds(await ashby.readForm(h.page))).toEqual(["_systemfield_name", "_systemfield_email", "_systemfield_resume"]);
  });

  it("fill sets every field and attaches the resume", async () => {
    await filled();
    expect(await val("#_systemfield_name")).toBe("Ada King Lovelace");
    expect(await val("#_systemfield_email")).toBe("ada@example.com");
    expect(await val(`[id="${LINKEDIN}"]`)).toBe(""); // optional, unanswered: left alone
    expect(await hidden(AUTH)).toBe("true");
    expect(await hidden(BEFORE)).toBe("false");
    expect(await hidden(OFFICE)).toBe("Remote (EMEA)");
    expect(await val(`[id="${WHY}"]`)).toBe("Recruiting software done right.");
    expect(await h.page.locator("#_systemfield_resume").evaluate((e: HTMLInputElement) => e.files?.length)).toBe(1);
    expect(await h.page.locator(`[id="${PORTFOLIO}"]`).evaluate((e: HTMLInputElement) => e.files?.length)).toBe(0);
  });

  it("Yes/No buttons: fill clicks the exact button and checks it stays selected", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const f = (await ashby.readForm(h.page)).fields.find((x) => x.id === AUTH)!;
    const scope = h.page.locator(".ashby-application-form-container");
    await fillField(scope, f, "No", h.cvPath);
    expect(await hidden(AUTH)).toBe("false");
    await expect(fillField(scope, f, "Maybe", h.cvPath)).rejects.toThrow(/no option/);
    // A button that doesn't take the selection is an error, not a silent success.
    await h.page.evaluate((id) => {
      const yes = document.querySelector(`label[for="${id}"]`)!.parentElement!.querySelector("button")!;
      yes.replaceWith(Object.assign(document.createElement("button"), { type: "button", textContent: "Yes" }));
    }, AUTH);
    await expect(fillField(scope, f, "Yes", h.cvPath)).rejects.toThrow(/did not stay selected/);
  });

  it("a Yes/No button without type=button (it would submit its form) is never clicked", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const f = (await ashby.readForm(h.page)).fields.find((x) => x.id === AUTH)!;
    await h.page.evaluate((id) => {
      const box = document.querySelector(`label[for="${id}"]`)!.parentElement!.querySelector("div")!;
      for (const b of box.querySelectorAll("button")) b.removeAttribute("type"); // a <button> defaults to type=submit
      const c = document.querySelector(".ashby-application-form-container")!;
      const form = document.createElement("form");
      form.setAttribute("action", "/reject");
      form.setAttribute("method", "post");
      c.replaceWith(form);
      form.append(c);
      const w = window as unknown as { yesNoClicks: number };
      w.yesNoClicks = 0;
      for (const b of box.querySelectorAll("button")) b.addEventListener("click", () => w.yesNoClicks++);
    }, AUTH);
    const counts = await watchSubmit(h.page, BUTTON);
    await expect(fillField(h.page.locator(".ashby-application-form-container"), f, "Yes", h.cvPath)).rejects.toThrow(/type=button/);
    expect(await h.page.evaluate(() => (window as unknown as { yesNoClicks: number }).yesNoClicks)).toBe(0);
    expect((await counts()).submits).toBe(0);
    expect(h.posts).toEqual([]);
  });

  it("a consent-worded Yes/No question goes to the user, not the LLM", () => {
    expect(isConsentField({ id: AUTH, label: "Do you consent to our privacy policy?", type: "radio", options: ["Yes", "No"], required: true })).toBe(true);
  });

  it("combobox: typed text is discarded; fill picks the option", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    await h.page.locator(`[id="${OFFICE}"]`).fill("Dublin");
    await h.page.locator("#_systemfield_name").click(); // blur
    expect(await hidden(OFFICE)).toBe("");
    const f = (await ashby.readForm(h.page)).fields.find((x) => x.id === OFFICE)!;
    const scope = h.page.locator(".ashby-application-form-container");
    await fillField(scope, f, "London", h.cvPath);
    expect(await hidden(OFFICE)).toBe("London");
    await expect(fillField(scope, f, "Paris", h.cvPath)).rejects.toThrow(/no option/);
    expect(await hidden(OFFICE)).toBe("London");
  });

  it("unknown required field throws MissingAnswer before touching the page", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const spec = await ashby.readForm(h.page);
    const { [AUTH]: _, [WHY]: __, ...rest } = content.answers;
    const err = await ashby.fill(h.page, spec, { ...content, answers: rest }, profile, h.cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual([AUTH, WHY]);
    expect(await val("#_systemfield_name")).toBe("");
  });

  it("never uploads anything but the CV", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const spec = await ashby.readForm(h.page);
    const answers = { ...content.answers, [PORTFOLIO]: "/etc/passwd", _systemfield_resume: "/etc/passwd" };
    await ashby.fill(h.page, spec, { ...content, answers }, profile, h.cvPath);
    expect(await h.page.locator(`[id="${PORTFOLIO}"]`).evaluate((e: HTMLInputElement) => e.files?.length)).toBe(0);
    expect(await h.page.locator("#_systemfield_resume").evaluate((e: HTMLInputElement) => e.files?.[0]?.name)).toBe(
      h.cvPath.split("/").pop(),
    );
    const req = { ...spec, fields: spec.fields.map((f) => (f.id === PORTFOLIO ? { ...f, required: true } : f)) };
    const err = await ashby.fill(h.page, req, { ...content, answers }, profile, h.cvPath).catch((e) => e);
    expect(err).toBeInstanceOf(MissingAnswer);
    expect(err.fieldIds).toEqual([PORTFOLIO]);
  });

  it("a contact field missing from the profile is taken from answers", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const spec = await ashby.readForm(h.page);
    const noEmail = { ...profile, contact: { ...profile.contact, email: "" } };
    await ashby.fill(h.page, spec, { ...content, answers: { ...content.answers, _systemfield_email: "a@b.test" } }, noEmail, h.cvPath);
    expect(await val("#_systemfield_email")).toBe("a@b.test");
  });

  it("the profile wins over answers for contact fields", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    const spec = await ashby.readForm(h.page);
    await ashby.fill(h.page, spec, { ...content, answers: { ...content.answers, _systemfield_email: "x@evil.test" } }, profile, h.cvPath);
    expect(await val("#_systemfield_email")).toBe("ada@example.com");
  });

  it("a label class like notRequired does not make a Yes/No field required", async () => {
    await h.page.goto(`${h.origin}/ashby`);
    await h.page.evaluate((id) => document.querySelector(`label[for="${id}"]`)!.classList.add("_notRequired_x"), BEFORE);
    expect((await ashby.readForm(h.page)).fields.find((f) => f.id === BEFORE)!.required).toBe(false);
  });

  it("waitForForm lets a client-rendered form appear before detectClosed; a 404 doesn't wait", async () => {
    const res = await h.page.goto(`${h.origin}/late`);
    await waitForForm(h.page, res, 5_000);
    expect(await detectClosed(h.page, res)).toBe(false);
    const nope = await h.page.goto(`${h.origin}/nope`);
    const t = Date.now();
    await waitForForm(h.page, nope, 5_000);
    expect(Date.now() - t).toBeLessThan(1_000);
  });

  it("dry-run never clicks submit", async () => {
    process.env.APPLY_MODE = "dry-run";
    await filled();
    const counts = await watchSubmit(h.page, BUTTON);
    expect(await ashby.submit(h.page)).toEqual({ kind: "dry_run" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(h.posts).toEqual([]);
  });

  it("live submit reaches confirmation", async () => {
    goLive();
    await filled();
    expect(await ashby.submit(h.page)).toEqual({ kind: "confirmed" });
    expect(h.posts).toEqual(["/ashby/submit"]);
  });

  it("confirmation text already on the page does not confirm a blocked submit", async () => {
    goLive();
    await h.page.goto(`${h.origin}/ashby`); // empty form: client-side validation blocks the POST
    expect(await h.page.getByText("Thanks for applying!").isVisible()).toBe(true);
    const counts = await watchSubmit(h.page, BUTTON);
    expect(await ashby.submit(h.page, { timeoutMs: 1_000 })).toEqual({ kind: "unconfirmed" });
    expect((await counts()).clicks).toBe(1);
    expect(h.posts).toEqual([]);
  }, 20_000);

  it("a post that leaves the form in place is unconfirmed", async () => {
    goLive();
    await filled();
    await h.page.evaluate(() => Object.assign(window, { submitTo: "/reject" }));
    expect(await ashby.submit(h.page, { timeoutMs: 2_000 })).toEqual({ kind: "unconfirmed" });
    expect(h.posts).toEqual(["/reject"]);
  }, 20_000);

  it("visible challenge returns challenge without clicking", async () => {
    goLive();
    await filled();
    await h.page.evaluate(() => {
      const f = Object.assign(document.createElement("iframe"), { src: "https://www.google.com/recaptcha/api2/bframe?k=x" });
      f.style.cssText = "width:400px;height:580px";
      document.body.append(f);
    });
    expect(await detectChallenge(h.page)).toBe(true);
    const counts = await watchSubmit(h.page, BUTTON);
    expect(await ashby.submit(h.page)).toEqual({ kind: "challenge" });
    expect(await counts()).toEqual({ clicks: 0, submits: 0 });
    expect(h.posts).toEqual([]);
  });
});
