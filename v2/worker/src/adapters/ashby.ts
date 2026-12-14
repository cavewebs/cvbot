import type { Page } from "playwright";
import type { FormField, Profile } from "@cvbot/db/src/types.ts";
import { fillField, formHash, formState, MissingAnswer, readFields, submitForm } from "./common.ts";
import type { Adapter } from "./types.ts";

// Ashby renders the form client-side and swaps the container for a success message after its own POST.
const form = (page: Page) => page.locator(".ashby-application-form-container").first();
const CONFIRMED = /application was successfully submitted|thank(?:s| you) for (?:your application|applying)/i;
const CONTACT: Record<string, (p: Profile) => string | undefined> = {
  _systemfield_name: (p) => p.contact.name,
  _systemfield_email: (p) => p.contact.email,
};
const RESUME = "_systemfield_resume";
const AUTO = new Set([...Object.keys(CONTACT), RESUME]);

export const ashby: Adapter = {
  kind: "ashby",

  async readForm(page) {
    const fields = await readFields(form(page));
    // No standard cover-letter text field on Ashby; a custom one is answered like any other question.
    return { fields, hasCoverLetter: false, hash: formHash(fields) };
  },

  autoFilledIds: (spec) => spec.fields.filter((f) => AUTO.has(f.id)).map((f) => f.id),

  async fill(page, spec, content, profile, cvPath) {
    const value = (f: FormField): string | undefined => {
      // Only the CV is ever uploaded; any other file field stays unfilled (MissingAnswer if required).
      if (f.type === "file") return f.id === RESUME ? cvPath : undefined;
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

  submit: (page, opts) =>
    submitForm(page, form(page), form(page).locator(".ashby-application-form-submit-button").first(), CONFIRMED, opts),
  state: (page) => formState(page, form(page), CONFIRMED),
};
