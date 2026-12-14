import type { Page } from "playwright";
import type { FormField } from "@cvbot/db/src/types.ts";
import { fillField, formHash, MissingAnswer, readFields, submitForm } from "./common.ts";
import type { Adapter } from "./types.ts";

const form = (page: Page) => page.locator("form#application-form, form:has(#first_name)").first();
const CONFIRMED = /thank you for applying|application (?:has been )?(?:submitted|received)/i;

export const greenhouse: Adapter = {
  kind: "greenhouse",

  async readForm(page) {
    const fields = await readFields(form(page));
    return { fields, hasCoverLetter: fields.some((f) => f.id.startsWith("cover_letter")), hash: formHash(fields) };
  },

  async fill(page, spec, content, profile, cvPath) {
    const [first, ...rest] = profile.contact.name.trim().split(/\s+/);
    // Contact fields, CV and cover letter never come from answers.
    const fixed: Record<string, string | undefined> = {
      first_name: first,
      last_name: rest.join(" "),
      email: profile.contact.email,
      phone: profile.contact.phone,
      resume: cvPath,
      cover_letter_text: content.coverLetter,
    };
    const value = (f: FormField) => (f.id in fixed ? fixed[f.id] : content.answers[f.id]);
    const missing = spec.fields.filter((f) => f.required && !value(f)).map((f) => f.id);
    if (missing.length) throw new MissingAnswer(missing);
    const scope = form(page);
    for (const f of spec.fields) {
      const v = value(f);
      if (v) await fillField(scope, f, v);
    }
  },

  submit: (page) => submitForm(page, form(page).locator("button[type=submit], input[type=submit]").first(), CONFIRMED),
};
