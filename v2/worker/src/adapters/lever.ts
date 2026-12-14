import type { Page } from "playwright";
import type { FormField, Profile } from "@cvbot/db/src/types.ts";
import { fillField, formHash, formState, MissingAnswer, readFields, submitForm } from "./common.ts";
import type { Adapter } from "./types.ts";

const form = (page: Page) => page.locator("form#application-form, form:has([name=resume])").first();
const CONFIRMED = /application submitted|thank(?:s| you) for (?:your application|applying)/i;
// Inputs without an id are keyed by name (common.ts). Lever has one full-name field.
const CONTACT: Record<string, (p: Profile) => string | undefined> = {
  "name:name": (p) => p.contact.name,
  "name:email": (p) => p.contact.email,
  "name:phone": (p) => p.contact.phone,
};
const RESUME = new Set(["resume-upload-input", "name:resume"]);
const COVER_TEXT = new Set(["additional-information", "name:comments"]); // "Additional information": the cover letter
// R24: "Current company" is the profile's role with no end date, else blank; never the LLM or answers.
const ORG = "name:org";
const currentEmployer = (p: Profile) => p.experience.find((e) => !e.end?.trim())?.employer;
const AUTO = new Set([...Object.keys(CONTACT), ...RESUME, ...COVER_TEXT, ORG]);

export const lever: Adapter = {
  kind: "lever",

  async readForm(page) {
    const fields = await readFields(form(page), { keyByName: true, question: [".application-question", ".application-label"] });
    return { fields, hasCoverLetter: fields.some((f) => COVER_TEXT.has(f.id)), hash: formHash(fields) };
  },

  autoFilledIds: (spec) => spec.fields.filter((f) => AUTO.has(f.id)).map((f) => f.id),
  coverLetterId: (spec) => spec.fields.find((f) => COVER_TEXT.has(f.id))?.id,

  async fill(page, spec, content, profile, cvPath) {
    const value = (f: FormField): string | undefined => {
      // Only the CV is ever uploaded; any other file field stays unfilled (MissingAnswer if required).
      if (f.type === "file") return RESUME.has(f.id) ? cvPath : undefined;
      if (COVER_TEXT.has(f.id)) return content.answers[f.id] ?? content.coverLetter; // the user's own letter wins
      if (f.id === ORG) return currentEmployer(profile);
      if (Object.hasOwn(CONTACT, f.id)) return CONTACT[f.id](profile) || content.answers[f.id]; // profile first, answers if absent
      return content.answers[f.id];
    };
    const missing = spec.fields.filter((f) => f.required && !value(f)).map((f) => f.id);
    if (missing.length) throw new MissingAnswer(missing);
    const scope = form(page);
    for (const f of spec.fields) {
      const v = value(f);
      if (v) await fillField(scope, f, v, cvPath);
    }
  },

  // #btn-submit runs Lever's invisible hCaptcha, which posts the form or shows a challenge (detected, never touched).
  submit: (page, opts) => submitForm(page, form(page), form(page).locator("#btn-submit"), CONFIRMED, opts),
  state: (page) => formState(page, form(page), CONFIRMED),
};
