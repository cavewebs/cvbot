import type { Profile } from "@cvbot/db/src/types.ts";
import { UserError } from "./errors.ts";

// The tailored CV text (worker tailor.ts render): line 0 is the summary, ALL-CAPS lines are section headings,
// "- " lines are bullets. Only the summary and the EXPERIENCE bullets are the user's to edit: headers, dates,
// education and certifications come from the profile and stay as they are.
const HEADING = /^[A-Z][A-Z &/]+$/;

export type EditableLine = { index: number; kind: "summary" | "bullet"; text: string };

export function editableLines(cvText: string): EditableLine[] {
  const out: EditableLine[] = [];
  let section = "";
  cvText.split("\n").forEach((line, index) => {
    if (index === 0) return void out.push({ index, kind: "summary", text: line });
    const t = line.trim();
    if (HEADING.test(t)) section = t;
    else if (section === "EXPERIENCE" && t.startsWith("- ")) out.push({ index, kind: "bullet", text: t.slice(2) });
  });
  return out;
}

/** Puts edited summary/bullet text back into the CV; every other line is kept from `cvText`. */
export function withEdits(cvText: string, edits: Map<number, string>): string {
  const lines = cvText.split("\n");
  for (const e of editableLines(cvText)) {
    const v = (edits.get(e.index) ?? e.text).replace(/\s+/g, " ").trim();
    lines[e.index] = e.kind === "bullet" ? `- ${v}` : v;
  }
  return lines.join("\n");
}

/** Validates that `edited` differs from `original` only in the summary and EXPERIENCE bullets. Throws otherwise. */
export function checkCvEdits(original: string, edited: string): void {
  const a = original.split("\n");
  const b = edited.split("\n");
  const fail = () => { throw new UserError("Only the summary and experience bullet points can be edited."); };
  if (a.length !== b.length) fail();
  const editable = new Map(editableLines(original).map((e) => [e.index, e.kind]));
  b.forEach((line, i) => {
    if (line === a[i]) return;
    const kind = editable.get(i);
    if (!kind) fail();
    if (kind === "summary" && (line.trim().startsWith("- ") || HEADING.test(line.trim()))) fail();
    if (kind === "bullet" && !/^- \S/.test(line)) fail();
  });
}

/** The untailored summary and bullets, laid out like the tailored ones, for the word diff. */
export function originalText(p: Profile): string {
  return [p.summary, ...p.experience.flatMap((e) => e.bullets.map((b) => `- ${b}`))].join("\n");
}

export const tailoredText = (cvText: string): string =>
  editableLines(cvText).map((e) => (e.kind === "bullet" ? `- ${e.text}` : e.text)).join("\n");
