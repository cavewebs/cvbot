import type { Page } from "playwright";
import type { atsKind } from "@cvbot/db/src/schema.ts";
import type { AppContent, FormSpec, Profile } from "@cvbot/db/src/types.ts";

export type AtsKind = (typeof atsKind.enumValues)[number];

export type SubmitResult =
  | { kind: "confirmed" }
  | { kind: "challenge" }
  | { kind: "closed" }
  | { kind: "error"; message: string }
  | { kind: "dry_run" };

export interface Adapter {
  kind: AtsKind;
  readForm(page: Page): Promise<FormSpec>;
  fill(page: Page, spec: FormSpec, content: AppContent, profile: Profile, cvPath: string): Promise<void>;
  submit(page: Page): Promise<SubmitResult>;
}
