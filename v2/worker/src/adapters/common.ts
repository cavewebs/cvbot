import { createHash } from "node:crypto";
import type { Locator, Page, Response } from "playwright";
import type { FormField, FormSpec } from "@cvbot/db/src/types.ts";
import type { FormState, SubmitOptions, SubmitResult } from "./types.ts";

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

/** sha256 of the sorted id:type:required triples; labels and options don't count (formChanged compares those). */
export const formHash = (fields: FormField[]): string =>
  createHash("sha256").update(fields.map((f) => `${f.id}:${f.type}:${f.required}`).sort().join("\n")).digest("hex");

const wording = (f: FormField) => JSON.stringify([f.label.replace(/\s+/g, " ").trim().toLowerCase(), f.options ?? []]);
/**
 * True when the form on the page is not the one the content was prepared for: a different hash, or any field reworded
 * or given other options under the same id (an answer, consent above all, is never filled into a question it wasn't for).
 */
export function formChanged(prepared: FormSpec, now: FormSpec): boolean {
  if (prepared.hash !== now.hash) return true;
  const before = new Map(prepared.fields.map((f) => [f.id, wording(f)]));
  return now.fields.some((f) => before.get(f.id) !== wording(f));
}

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
const cleanLabel = (s: string) => clean(s.replace(/\s+/g, " ").trim().replace(/\s*[*✱]$/, "")); // Lever marks required with ✱

const q = (s: string) => s.replace(/["\\]/g, "\\$&");
/** A field id is the element's id; an element without one is keyed `name:<name>` (Lever's inputs have no ids). */
const byId = (scope: Locator, id: string) =>
  scope.locator(id.startsWith("name:") ? `[name="${q(id.slice(5))}"]` : `[id="${q(id)}"]`);
const CHOICE = ":is([type=radio], [type=checkbox])";
/** Inputs of a radio/checkbox group: inside the fieldset with that id, or sharing that name. */
const groupInputs = (scope: Locator, id: string) =>
  scope.locator(
    id.startsWith("name:")
      ? `input${CHOICE}[name="${q(id.slice(5))}"]`
      : `[id="${q(id)}"] input${CHOICE}, input${CHOICE}[name="${q(id)}"]`,
  );
/** The buttons of a Yes/No pair (Ashby): inside the element with that id, or beside the label for it. */
const yesNoButtons = (scope: Locator, id: string) =>
  scope.locator(`[id="${q(id)}"] > button, :has(> label[for="${q(id)}"]) button`);
const isPressed = (b: Element) =>
  ["aria-pressed", "aria-checked", "aria-selected"].some((a) => b.getAttribute(a) === "true") ||
  /(?:^|[\s_-])(?:active|selected)(?:$|[\s_-])/i.test(b.className); // "_active_x2", not "_inactive_"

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

/**
 * Reads native controls, ARIA comboboxes and Yes/No button pairs in `scope` (a form). Radios/checkboxes in a
 * fieldset[id] (or, with `keyByName`, sharing a name) are one field. Options (Lever):
 * - `keyByName`: an element without an id is keyed `name:<name>` instead of skipped.
 * - `question`: [container, label] selectors; a control without a label of its own takes the text of `label` inside
 *   its nearest `container` (Lever's custom questions).
 */
export async function readFields(
  scope: Locator,
  { keyByName = false, question = ["", ""] }: { keyByName?: boolean; question?: [string, string] } = {},
): Promise<FormField[]> {
  const raw = await scope.evaluate((form, [byName, qBox, qSel]) => {
    type Raw = { id: string; label: string; type: string; options?: string[]; required: boolean };
    const text = (el: Element | null | undefined) => el?.textContent ?? "";
    const byIds = (ids: string | null) => (ids ?? "").split(/\s+/).map((i) => text(document.getElementById(i))).join(" ");
    const question = (el: Element) => (qBox && qSel ? text(el.closest(qBox)?.querySelector(qSel)) : "");
    const labelOf = (el: Element): string => {
      if (el.getAttribute("aria-labelledby")) return byIds(el.getAttribute("aria-labelledby"));
      const group = el.closest("[role=group][aria-labelledby]");
      if (group) return byIds(group.getAttribute("aria-labelledby"));
      const forLabel = el.id && form.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      return forLabel ? text(forLabel) : el.getAttribute("aria-label") ?? (question(el) || text(el.closest("label")));
    };
    const starred = (label: string) => /[*✱]\s*$/.test(label.trim());
    const req = (el: Element, label: string) =>
      (el as HTMLInputElement).required ||
      el.getAttribute("aria-required") === "true" ||
      el.closest("[aria-required=true]") !== null ||
      starred(label);
    const out: Raw[] = [];
    const groups = new Map<string, Raw>();
    for (const el of form.querySelectorAll("input, textarea, select, button")) {
      const input = el as HTMLInputElement;
      if (el.tagName === "BUTTON") {
        // A Yes/No pair of buttons (Ashby) is a radio field, keyed by its container's id or its label's `for`.
        const box = el.parentElement!;
        const pair = [...box.children].filter((c) => c.tagName === "BUTTON");
        if (pair[0] !== el || pair.map((b) => text(b).trim()).join("|") !== "Yes|No") continue;
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        const lab = (box.id && form.querySelector(`label[for="${CSS.escape(box.id)}"]`)) ||
          box.parentElement?.querySelector(":scope > label[for]");
        const id = box.id || lab?.getAttribute("for");
        if (!id) continue;
        const label = lab ? text(lab) : labelOf(box);
        // Ashby marks required with a class (the star is CSS): a class token, so "notRequired" doesn't count.
        const required = req(box, label) || /(?:^|[\s_-])required(?:$|[\s_-])/i.test(lab?.className ?? "");
        out.push({ id, label, type: "radio", options: ["Yes", "No"], required });
        continue;
      }
      const t = el.tagName === "INPUT" ? input.type : el.tagName.toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].includes(t)) continue;
      // File inputs are often visually hidden behind an "Attach" button; anything else hidden is not a field.
      if (t !== "file" && (!el.checkVisibility({ visibilityProperty: true }) || el.closest("[aria-hidden=true]"))) continue;
      const named = (n: string) => form.querySelectorAll(`input[type=checkbox][name="${CSS.escape(n)}"]`).length > 1;
      if ((t === "radio" || t === "checkbox") && (el.closest("fieldset[id]") || t === "radio" || (byName && !el.id && input.name && named(input.name)))) {
        const fs = el.closest("fieldset[id]");
        const id = fs?.id || (byName && input.name ? `name:${input.name}` : input.name);
        if (!id) continue;
        let g = groups.get(id);
        if (!g) {
          const label = fs ? text(fs.querySelector("legend")) : labelOf(el);
          g = { id, label, type: t, options: [], required: fs ? req(fs, label) : starred(label) };
          groups.set(id, g);
          out.push(g);
        }
        g.options!.push(text(el.closest("label")) || input.value);
        g.required ||= input.required;
        continue;
      }
      const id = el.id || (byName && input.name && `name:${input.name}`);
      if (!id) continue;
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
      out.push({ id, label, type, ...(options && { options }), required: req(el, label) });
    }
    return out;
  }, [keyByName, ...question] as const);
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
    if (f.type === "radio") {
      for (const b of await yesNoButtons(scope, f.id).all()) {
        if (clean(await b.innerText()) !== value) continue;
        // A <button> without type=button submits its form: in a dry run that would send the application.
        if (!(await b.evaluate((e: HTMLButtonElement) => e.type === "button"))) {
          throw new Error(`${f.id}: refusing to click a choice button that is not type=button (it could submit the form)`);
        }
        await b.click();
        if (await b.evaluate(isPressed)) return;
        throw new Error(`${f.id}: "${value}" did not stay selected`);
      }
    }
    throw new Error(`no option "${value}" for ${f.id}`);
  }
  if (f.type === "checkbox") return el.setChecked(/^(yes|true)$/i.test(value.trim()));
  await el.fill(value);
}

/**
 * Where the application stands on `page`. "confirmed" needs the confirmation text AND the form gone: a URL change alone
 * proves nothing (a validation error can re-render the form elsewhere), and text already on the page can't confirm.
 */
export async function formState(page: Page, form: Locator, confirmed: RegExp): Promise<FormState> {
  if (await visible(form)) return "form";
  return (await visible(page.getByText(confirmed).first())) ? "confirmed" : "gone";
}

/**
 * Dry-run: returns without clicking. Live: refuses on a visible challenge (`error` is only for failures before the
 * click). After the click: `confirmed` (confirmation text AND the form gone, so text already on the page can't confirm)
 * wins over everything; `challenge` only while the form still shows (a challenge beside a confirmation must not send it
 * again from the live view); otherwise `unconfirmed` — it may have gone through, so never retry it.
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
  const settled = async (): Promise<SubmitResult | null> => {
    const s = await formState(page, form, confirmed);
    if (s === "confirmed") return { kind: "confirmed" };
    return s === "form" && (await detectChallenge(page)) ? { kind: "challenge" } : null;
  };
  const first = await settled();
  if (first) return first;
  // Give a late challenge (or a late confirmation) a moment to show before settling on unconfirmed.
  await frame.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
  return (await settled()) ?? { kind: "unconfirmed" };
}
