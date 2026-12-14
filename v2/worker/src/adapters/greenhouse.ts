import type { Page } from "playwright";
import type { FormField } from "@cvbot/db/src/types.ts";
import { fillField, formHash, formState, MissingAnswer, readFields, submitForm } from "./common.ts";
import type { Adapter } from "./types.ts";

const form = (page: Page) => page.locator("form#application-form, form:has(#first_name)").first();
const CONFIRMED = /thank you for applying|application (?:has been )?(?:submitted|received)/i;
const CONTACT = ["first_name", "last_name", "email", "phone"];
const RESUME = "resume";
const COVER_TEXT = "cover_letter_text";
const AUTO = new Set([...CONTACT, RESUME, COVER_TEXT]);

export const greenhouse: Adapter = {
  kind: "greenhouse",

  async readForm(page) {
    const fields = await readFields(form(page));
    return { fields, hasCoverLetter: fields.some((f) => f.id.startsWith("cover_letter")), hash: formHash(fields) };
  },

  autoFilledIds: (spec) => spec.fields.filter((f) => AUTO.has(f.id)).map((f) => f.id),
  coverLetterId: (spec) => spec.fields.find((f) => f.id === COVER_TEXT)?.id,

  async fill(page, spec, content, profile, cvPath) {
    const [first, ...rest] = profile.contact.name.trim().split(/\s+/);
    const contact: Record<string, string | undefined> = {
      first_name: first,
      last_name: rest.join(" "),
      email: profile.contact.email,
      phone: profile.contact.phone,
    };
    const value = (f: FormField): string | undefined => {
      // Only the CV is ever uploaded; any other file field stays unfilled (MissingAnswer if required).
      if (f.type === "file") return f.id === RESUME ? cvPath : undefined;
      if (f.id === COVER_TEXT) return content.answers[f.id] ?? content.coverLetter; // the user's own letter wins
      if (CONTACT.includes(f.id)) return contact[f.id] || content.answers[f.id]; // profile first, answers if absent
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
    submitForm(page, form(page), form(page).locator("button[type=submit], input[type=submit]").first(), CONFIRMED, opts),
  state: (page) => formState(page, form(page), CONFIRMED),
};
