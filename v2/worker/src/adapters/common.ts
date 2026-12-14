import { createHash } from "node:crypto";
import type { Locator, Page, Response } from "playwright";
import type { FormField } from "@cvbot/db/src/types.ts";
import type { SubmitResult } from "./types.ts";

/** Live submits only when APPLY_MODE=live; anything else is dry-run. */
export const isLive = (): boolean => process.env.APPLY_MODE === "live";

/** A required field has no value to fill; Task 10 turns this into needs_input. */
export class MissingAnswer extends Error {
  fieldIds: string[];
  constructor(fieldIds: string[]) {
    super(`no answer for required fields: ${fieldIds.join(", ")}`);
    this.name = "MissingAnswer";
    this.fieldIds = fieldIds;
  }
}

/** sha256 of the sorted id:type:required triples; labels and options don't count. */
export const formHash = (fields: FormField[]): string =>
  createHash("sha256").update(fields.map((f) => `${f.id}:${f.type}:${f.required}`).sort().join("\n")).digest("hex");

// Detection only: we never interact with a challenge widget. Invisible reCAPTCHA's badge is not a challenge.
const CHALLENGE_FRAME =
  'iframe[src*="recaptcha"]:not([src*="size=invisible"]), iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare.com"]';
const CHALLENGE_TEXT = /verify (?:that )?you(?: are|'re) (?:a )?human|are you a robot|complete the security check/i;
const CLOSED_TEXT = /no longer (?:open|accepting applications)|position has been filled/i;

const visible = (l: Locator) => l.isVisible().catch(() => false);

export async function detectChallenge(page: Page): Promise<boolean> {
  for (const f of await page.locator(CHALLENGE_FRAME).all()) if (await visible(f)) return true;
  return visible(page.getByText(CHALLENGE_TEXT).first());
}

/** True for a 404, a "no longer open"/"filled" notice, or a page without an application form (no file input). */
export async function detectClosed(page: Page, response?: Response | null): Promise<boolean> {
  if (response?.status() === 404) return true;
  if (await visible(page.getByText(CLOSED_TEXT).first())) return true;
  return (await page.locator("input[type=file]").count()) === 0;
}

/** Form text is untrusted: plain text, whitespace collapsed, trimmed, capped at 500 chars. */
const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 500);
const cleanLabel = (s: string) => clean(s.replace(/\s+/g, " ").trim().replace(/\s*\*$/, ""));

const q = (s: string) => s.replace(/["\\]/g, "\\$&");
const byId = (scope: Locator, id: string) => scope.locator(`[id="${q(id)}"]`);
/** Inputs of a radio/checkbox group: inside the fieldset with that id, or sharing that name. */
const groupInputs = (scope: Locator, id: string) => scope.locator(`[id="${q(id)}"] input, input[name="${q(id)}"]`);

/** Reads native controls in `scope` (a form). Radios/checkboxes inside a fieldset[id] become one field. */
export async function readFields(scope: Locator): Promise<FormField[]> {
  const raw = await scope.evaluate((form) => {
    type Raw = { id: string; label: string; type: string; options?: string[]; required: boolean };
    const text = (el: Element | null | undefined) => el?.textContent ?? "";
    const byIds = (ids: string | null) => (ids ?? "").split(/\s+/).map((i) => text(document.getElementById(i))).join(" ");
    const labelOf = (el: Element): string => {
      if (el.getAttribute("aria-labelledby")) return byIds(el.getAttribute("aria-labelledby"));
      const group = el.closest("[role=group][aria-labelledby]");
      if (group) return byIds(group.getAttribute("aria-labelledby"));
      const forLabel = el.id && form.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      return forLabel ? text(forLabel) : el.getAttribute("aria-label") ?? text(el.closest("label"));
    };
    const req = (el: Element, label: string) =>
      (el as HTMLInputElement).required ||
      el.getAttribute("aria-required") === "true" ||
      el.closest("[aria-required=true]") !== null ||
      /\*\s*$/.test(label.trim());
    const out: Raw[] = [];
    const groups = new Map<string, Raw>();
    for (const el of form.querySelectorAll("input, textarea, select")) {
      const input = el as HTMLInputElement;
      const t = el.tagName === "INPUT" ? input.type : el.tagName.toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].includes(t)) continue;
      if ((t === "radio" || t === "checkbox") && (el.closest("fieldset[id]") || t === "radio")) {
        const fs = el.closest("fieldset[id]");
        const id = fs?.id || input.name;
        if (!id) continue;
        let g = groups.get(id);
        if (!g) {
          const label = fs ? text(fs.querySelector("legend")) : labelOf(el);
          g = { id, label, type: t, options: [], required: fs ? req(fs, label) : false };
          groups.set(id, g);
          out.push(g);
        }
        g.options!.push(text(el.closest("label")) || input.value);
        g.required ||= input.required;
        continue;
      }
      if (!el.id) continue;
      const label = labelOf(el);
      const type =
        t === "select" ? ((el as HTMLSelectElement).multiple ? "multiselect" : "select")
        : t === "textarea" || t === "file" || t === "date" || t === "checkbox" ? t
        : "text";
      const options =
        t === "select" ? [...(el as HTMLSelectElement).options].filter((o) => o.value !== "").map((o) => o.text) : undefined;
      out.push({ id: el.id, label, type, ...(options && { options }), required: req(el, label) });
    }
    return out;
  });
  return raw.map((f) => ({
    ...f,
    type: f.type as FormField["type"],
    label: cleanLabel(f.label),
    ...(f.options && { options: f.options.map(clean) }),
  }));
}

/** Fills one field read by readFields. Options are matched on their cleaned text. */
export async function fillField(scope: Locator, f: FormField, value: string): Promise<void> {
  const el = byId(scope, f.id);
  if (f.type === "file") return el.setInputFiles(value);
  if (f.type === "select" || f.type === "multiselect") {
    const index = await el.evaluate(
      (s: HTMLSelectElement, v) => [...s.options].findIndex((o) => o.text.replace(/\s+/g, " ").trim().slice(0, 500) === v),
      value,
    );
    if (index < 0) throw new Error(`no option "${value}" for ${f.id}`);
    await el.selectOption({ index });
    return;
  }
  if ((f.type === "radio" || f.type === "checkbox") && f.options?.length) {
    const inputs = await groupInputs(scope, f.id).all();
    for (const i of inputs) {
      const label = await i.evaluate((e: HTMLInputElement) => e.closest("label")?.textContent || e.value);
      if (clean(label) === value) return i.check();
    }
    throw new Error(`no option "${value}" for ${f.id}`);
  }
  if (f.type === "checkbox") return el.setChecked(/^(yes|true)$/i.test(value.trim()));
  await el.fill(value);
}

/**
 * Dry-run: returns without clicking. Live: refuses on a visible challenge, clicks, waits up to 30 s for
 * navigation or confirmation text, then re-checks for a challenge before looking for confirmation.
 */
export async function submitForm(page: Page, button: Locator, confirmed: RegExp): Promise<SubmitResult> {
  if (!isLive()) return { kind: "dry_run" };
  if (await detectChallenge(page)) return { kind: "challenge" };
  const before = page.url();
  const timeout = 30_000;
  await button.click();
  await Promise.race(
    [
      page.waitForURL((u) => u.href !== before, { timeout }),
      page.getByText(confirmed).first().waitFor({ timeout }),
      page.locator(CHALLENGE_FRAME).first().waitFor({ state: "visible", timeout }),
    ].map((p) => p.catch(() => {})),
  );
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  if (await detectChallenge(page)) return { kind: "challenge" };
  if (await visible(page.getByText(confirmed).first())) return { kind: "confirmed" };
  return { kind: "error", message: "no confirmation after submit" };
}
