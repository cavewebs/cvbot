import { Profile } from "@cvbot/db/src/types.ts";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { structured } from "./llm.ts";

export class UnreadableCv extends Error {
  constructor() { super("no extractable text in CV (scanned or empty file)"); }
}

const MIN_CHARS = 200;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function extractText(file: Buffer, mime: string): Promise<string> {
  if (mime === "application/pdf") {
    const parser = new PDFParse({ data: new Uint8Array(file) });
    try { return (await parser.getText()).text; } finally { await parser.destroy(); }
  }
  if (mime === DOCX) return (await mammoth.extractRawText({ buffer: file })).value;
  throw new Error(`unsupported CV type: ${mime}`);
}

const SYSTEM = `You extract a structured profile from CV text.
Copy facts only, exactly as written in the CV. Leave any field you cannot find empty (omit it, or use an empty list). Never infer, guess or complete dates: if a date is not stated, leave it out. Do not add employers, titles, degrees, certifications or skills that are not in the text. Write dates as they appear, preferably YYYY-MM when the month is given, else YYYY. A current role has no end date.`;

export async function extractProfile(file: Buffer, mime: string): Promise<Profile> {
  const text = (await extractText(file, mime)).trim();
  if (text.length < MIN_CHARS) throw new UnreadableCv();
  const out = await structured({ model: "fast", system: SYSTEM, user: `<cv>\n${text}\n</cv>`, schema: Profile });
  return Profile.parse(out); // applies defaults for fakes and real output alike
}
