import type { Page } from "playwright";
import type { atsKind } from "@cvbot/db/src/schema.ts";
import type { AppContent, FormSpec, Profile } from "@cvbot/db/src/types.ts";

export type AtsKind = (typeof atsKind.enumValues)[number];

export type SubmitResult =
  | { kind: "confirmed" }
  | { kind: "challenge" }
  | { kind: "closed" }
  | { kind: "error"; message: string } // failed before the submit click: safe to retry
  | { kind: "unconfirmed" } // clicked, but no confirmation seen: it may have gone through, never auto-retry
  | { kind: "dry_run" };

/** "form": the application form is showing; "confirmed": the ATS's confirmation is; "gone": neither. */
export type FormState = "form" | "confirmed" | "gone";

export type SubmitOptions = { timeoutMs?: number }; // wait after the click; default 30 s

export interface Adapter {
  kind: AtsKind;
  readForm(page: Page): Promise<FormSpec>;
  fill(page: Page, spec: FormSpec, content: AppContent, profile: Profile, cvPath: string): Promise<void>;
  submit(page: Page, opts?: SubmitOptions): Promise<SubmitResult>;
  /** The same confirmation check submit uses, for a page a person is driving (Task 15's live view). */
  state(page: Page): Promise<FormState>;
  /** Ids in `spec` the adapter fills itself (contact, CV, cover letter): not for tailoring to answer. */
  autoFilledIds(spec: FormSpec): string[];
  /** The cover-letter text field in `spec`, if the adapter fills one. */
  coverLetterId?(spec: FormSpec): string | undefined;
}
