import { createHash } from "node:crypto";
import type { Locator, Page, Response } from "playwright";
import type { FormField } from "@cvbot/db/src/types.ts";
import type { SubmitOptions, SubmitResult } from "./types.ts";

/** Live submits need both NODE_ENV=production and APPLY_MODE=live; anything else is dry-run. */
export const isLive = (): boolean => process.env.NODE_ENV === "production" && process.env.APPLY_MODE === "live";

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

/**
 * True for a 404, a "no longer open"/"filled" notice, or a page without an application form (no file input).
 * Call only after the form has had a chance to render (after load), or a slow page reads as closed.
 */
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

/** Opens a combobox and returns its listbox: the one aria-controls names, else the nearest one. */
async function openListbox(box: Locator): Promise<Locator> {
  if ((await box.getAttribute("aria-expanded")) !== "true") await box.click();
  const controls = await box.getAttribute("aria-controls");
  const list = controls
    ? box.page().locator(`[id="${q(controls)}"]`)
    : box.locator('xpath=ancestor::*[.//*[@role="listbox"]][1]').locator("[role=listbox]").first();
  await list.waitFor({ state: "visible", timeout: 5_000 });
  return list;
}

/** Reads native controls and ARIA comboboxes in `scope` (a form). Radios/checkboxes in a fieldset[id] are one field. */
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
      // File inputs are often visually hidden behind an "Attach" button; anything else hidden is not a field.
      if (t !== "file" && !el.checkVisibility({ visibilityProperty: true })) continue;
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
      const combo = el.getAttribute("role") === "combobox";
      const type = combo
        ? el.getAttribute("aria-multiselectable") === "true" ? "multiselect" : "select"
        : t === "select" ? ((el as HTMLSelectElement).multiple ? "multiselect" : "select")
        : t === "textarea" || t === "file" || t === "date" || t === "checkbox" ? t
        : "text";
      const options =
        t === "select" ? [...(el as HTMLSelectElement).options].filter((o) => o.value !== "").map((o) => o.text)
        : combo ? [] // read below by opening the menu
        : undefined;
      out.push({ id: el.id, label, type, ...(options && { options }), required: req(el, label) });
    }
    return out;
  });
  const fields: FormField[] = [];
  for (const f of raw) {
    let options = f.options;
    const box = byId(scope, f.id);
    if (options?.length === 0 && (await box.getAttribute("role")) === "combobox") {
      const list = await openListbox(box);
      options = await list.locator("[role=option]").allTextContents();
      if ((await list.getAttribute("aria-multiselectable")) === "true") f.type = "multiselect";
      await box.press("Escape");
    }
    fields.push({
      ...f,
      type: f.type as FormField["type"],
      label: cleanLabel(f.label),
      ...(options && { options: options.map(clean) }),
    });
  }
  return fields;
}

/**
 * Fills one field read by readFields. Options are matched on their cleaned text; a combobox only ever gets an option
 * click, never typed text. A file field accepts only `allowedUpload` (the CV): nothing else on disk is ever uploaded.
 */
export async function fillField(scope: Locator, f: FormField, value: string, allowedUpload: string): Promise<void> {
  const el = byId(scope, f.id);
  if (f.type === "file") {
    if (value !== allowedUpload) throw new Error(`refusing to upload anything but the CV into ${f.id}`);
    return el.setInputFiles(value);
  }
  if ((f.type === "select" || f.type === "multiselect") && (await el.getAttribute("role")) === "combobox") {
    const list = await openListbox(el);
    const opt = list.getByRole("option", { name: value, exact: true });
    if ((await opt.count()) !== 1) throw new Error(`no option "${value}" for ${f.id}`);
    await opt.click();
    if ((await el.getAttribute("aria-expanded")) === "true") await el.press("Escape");
    // The chosen value shows in the nearest ancestor with text (react-select's value container).
    const shown = await el.evaluate((e) => {
      for (let a = e.parentElement; a; a = a.parentElement) if (a.textContent?.trim()) return a.textContent;
      return "";
    });
    const s = clean(shown);
    if (f.type === "select" ? s !== value : !s.includes(value)) throw new Error(`${f.id} shows "${s}", not "${value}"`);
    return;
  }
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
    for (const i of await groupInputs(scope, f.id).all()) {
      const label = await i.evaluate((e: HTMLInputElement) => e.closest("label")?.textContent || e.value);
      if (clean(label) === value) return i.check();
    }
    throw new Error(`no option "${value}" for ${f.id}`);
  }
  if (f.type === "checkbox") return el.setChecked(/^(yes|true)$/i.test(value.trim()));
  await el.fill(value);
}

/**
 * Dry-run: returns without clicking. Live: refuses on a visible challenge (`error` is only for failures before the
 * click). After the click: `challenge`, `confirmed` (confirmation text AND the form gone, so text already on the
 * page can't confirm), otherwise `unconfirmed` — it may have gone through, so never retry it.
 */
export async function submitForm(
  page: Page,
  form: Locator,
  button: Locator,
  confirmed: RegExp,
  { timeoutMs = 30_000 }: SubmitOptions = {},
): Promise<SubmitResult> {
  if (!isLive()) return { kind: "dry_run" };
  if (await detectChallenge(page)) return { kind: "challenge" };
  const before = page.url();
  try {
    await button.click({ trial: true, timeout: 10_000 }); // actionability only: nothing is clicked
  } catch (e) {
    return { kind: "error", message: `submit click failed: ${(e as Error).message.split("\n")[0]}` };
  }
  // From here the click may have happened (a throw can be a navigation timeout after it): never return `error`.
  await button.click({ timeout: 10_000, noWaitAfter: true }).catch(() => {});
  const timeout = timeoutMs;
  const frame = page.locator(CHALLENGE_FRAME).first();
  await Promise.race(
    [
      page.waitForURL((u) => u.href !== before, { timeout }),
      form.waitFor({ state: "hidden", timeout }),
      frame.waitFor({ state: "visible", timeout }),
    ].map((p) => p.catch(() => {})),
  );
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  // A URL change alone proves nothing (a validation error can re-render the form elsewhere): the form must be gone.
  const done = async () => !(await visible(form)) && (await visible(page.getByText(confirmed).first()));
  if (await detectChallenge(page)) return { kind: "challenge" };
  if (await done()) return { kind: "confirmed" };
  // Give a late challenge a moment to show before settling on unconfirmed.
  await frame.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
  if (await detectChallenge(page)) return { kind: "challenge" };
  return (await done()) ? { kind: "confirmed" } : { kind: "unconfirmed" };
}
