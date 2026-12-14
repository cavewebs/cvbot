import { Profile } from "@cvbot/db/src/types.ts";
import JSZip from "jszip";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { structured } from "./llm.ts";

export class UnreadableCv extends Error {
  constructor(message = "no extractable text in CV (scanned or empty file)") { super(message); }
}

const MIN_CHARS = 200;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const MAX_FILE = 10 * 1024 * 1024;
const MAX_UNZIPPED = 50 * 1024 * 1024;
const MAX_PAGES = 20;
const MAX_TEXT = 60_000;

export async function extractText(file: Buffer, mimeRaw: string): Promise<string> {
  const mime = mimeRaw.split(";")[0].trim().toLowerCase();
  if (mime !== "application/pdf" && mime !== DOCX) throw new UnreadableCv(`unsupported CV type: ${mime}`);
  if (file.length > MAX_FILE) throw new UnreadableCv("CV file is larger than 10 MB");
  try {
    return mime === "application/pdf" ? await pdfText(file) : await docxText(file);
  } catch (e) {
    if (e instanceof UnreadableCv) throw e;
    throw new UnreadableCv("CV file is corrupt or not readable");
  }
}

async function pdfText(file: Buffer) {
  const parser = new PDFParse({ data: new Uint8Array(file) });
  try { return (await parser.getText({ first: MAX_PAGES, pageJoiner: "" })).text; } finally { await parser.destroy().catch(() => {}); }
}

async function docxText(file: Buffer) {
  const zip = await JSZip.loadAsync(file);
  let total = 0;
  // _data.uncompressedSize is the zip header's declared size (jszip internal, no public API)
  zip.forEach((_, f) => { total += (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0; });
  if (total > MAX_UNZIPPED) throw new UnreadableCv("CV file expands too large");
  return (await mammoth.extractRawText({ buffer: file })).value;
}


const SYSTEM = `You extract a structured profile from CV text.
Copy facts only, exactly as written in the CV. Leave any field you cannot find empty (omit it, or use an empty list). Never infer, guess or complete dates: if a date is not stated, leave it out. Do not add employers, titles, degrees, certifications or skills that are not in the text. Write dates as they appear, preferably YYYY-MM when the month is given, else YYYY. A current role has no end date.`;

export async function extractProfile(file: Buffer, mime: string): Promise<Profile> {
  const text = (await extractText(file, mime)).trim().slice(0, MAX_TEXT);
  if (text.length < MIN_CHARS) throw new UnreadableCv();
  const out = await structured({ model: "fast", system: SYSTEM, user: `<cv>\n${text}\n</cv>`, schema: Profile });
  return Profile.parse(out); // applies defaults for fakes and real output alike
}
