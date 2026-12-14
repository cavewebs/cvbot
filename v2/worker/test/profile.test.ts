import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";
import { Profile } from "@cvbot/db/src/types.ts";
import { LlmRefusal, setClient, setLlm, structured, type Llm } from "../src/llm.ts";
import { extractProfile, extractText, UnreadableCv } from "../src/profile.ts";

const cv = (f: string) => readFileSync(`${import.meta.dirname}/fixtures/cv/${f}`);
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

afterEach(() => { setLlm(null); setClient(undefined); });

describe("extractText", () => {
  it("extracts text from pdf and docx", async () => {
    expect(await extractText(cv("sample.pdf"), PDF)).toContain("Jane Q. Developer");
    expect(await extractText(cv("sample.docx"), DOCX)).toContain("Jane Q. Developer");
  });
  it("rejects a file with no extractable text", async () => {
    await expect(extractProfile(cv("scanned.pdf"), PDF)).rejects.toBeInstanceOf(UnreadableCv);
  });
});

describe("bounded and typed failures", () => {
  it("rejects files over 10 MB", async () => {
    await expect(extractText(Buffer.alloc(10 * 1024 * 1024 + 1), PDF)).rejects.toBeInstanceOf(UnreadableCv);
  });
  it("rejects a zip bomb docx", async () => {
    const z = new JSZip();
    z.file("word/document.xml", Buffer.alloc(51 * 1024 * 1024, 65));
    const buf = await z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    expect(buf.length).toBeLessThan(10 * 1024 * 1024);
    await expect(extractText(buf, DOCX)).rejects.toBeInstanceOf(UnreadableCv);
  });
  it("rejects a docx whose headers lie about uncompressed size", async () => {
    const z = new JSZip();
    z.file("word/document.xml", Buffer.alloc(51 * 1024 * 1024, 65));
    const buf = await z.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    for (let i = 0; i < buf.length - 30; i++) {
      if (buf.readUInt32LE(i) === 0x02014b50) buf.writeUInt32LE(100, i + 24); // central header
      else if (buf.readUInt32LE(i) === 0x04034b50) buf.writeUInt32LE(100, i + 22); // local header
    }
    await expect(extractText(buf, DOCX)).rejects.toThrow("expands too large");
  });
  it("many-page blank pdf is still unreadable (no page markers)", async () => {
    const n = 15;
    const kids = Array.from({ length: n }, (_, i) => `${3 + i} 0 R`).join(" ");
    const objs = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`,
      ...Array.from({ length: n }, () => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>")];
    let out = "%PDF-1.4\n"; const offs: number[] = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("") +
      `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
    await expect(extractProfile(Buffer.from(out), PDF)).rejects.toBeInstanceOf(UnreadableCv);
  });
  it("garbage labelled pdf and unknown mime are UnreadableCv", async () => {
    await expect(extractText(Buffer.from("not a pdf at all"), PDF)).rejects.toBeInstanceOf(UnreadableCv);
    await expect(extractText(Buffer.from("x"), "image/png")).rejects.toBeInstanceOf(UnreadableCv);
  });
  it("mime parameters are tolerated", async () => {
    expect(await extractText(cv("sample.pdf"), "Application/PDF; charset=binary")).toContain("Jane Q. Developer");
  });
  it("truncates text sent to the LLM", async () => {
    let sent = "";
    setLlm((async (o: Parameters<Llm>[0]) => { sent = o.user as string; return { contact: { name: "a", email: "b" } }; }) as Llm);
    const z = new JSZip(); // minimal docx with a huge paragraph
    z.file("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${"word ".repeat(30000)}</w:t></w:r></w:p></w:body></w:document>`);
    await extractProfile(await z.generateAsync({ type: "nodebuffer" }), DOCX);
    expect(sent.length).toBeLessThan(60_100);
  });
});

describe("extractProfile", () => {
  it("returns schema-valid profile", async () => {
    const calls: Parameters<Llm>[0][] = [];
    setLlm((async (o: Parameters<Llm>[0]) => {
      calls.push(o);
      return { contact: { name: "Jane Q. Developer", email: "jane@example.com" }, experience: [{ employer: "Acme Corp", title: "Senior Software Engineer", start: "2019-03" }] };
    }) as Llm);
    const p = await extractProfile(cv("sample.docx"), DOCX);
    expect(Profile.parse(p)).toEqual(p);
    expect(p.skills).toEqual([]); // defaults applied
    expect(calls[0].model).toBe("fast");
    expect(calls[0].user).toContain("Jane Q. Developer");
  });
  it("refusal surfaces as LlmRefusal", async () => {
    setLlm(async () => { throw new LlmRefusal(); });
    await expect(extractProfile(cv("sample.pdf"), PDF)).rejects.toBeInstanceOf(LlmRefusal);
  });
});

describe("structured with a real client shape", () => {
  const stub = (res: object) => ({ messages: { parse: async () => res } }) as never;
  const schema = Profile;
  it("throws LlmRefusal on refusal stop_reason", async () => {
    setClient(stub({ stop_reason: "refusal", parsed_output: null }));
    await expect(structured({ model: "fast", system: "s", user: "u", schema })).rejects.toBeInstanceOf(LlmRefusal);
  });
  it("throws LlmParseError when parsed_output is null", async () => {
    const { LlmParseError } = await import("../src/llm.ts");
    setClient(stub({ stop_reason: "end_turn", parsed_output: null }));
    await expect(structured({ model: "fast", system: "s", user: "u", schema })).rejects.toBeInstanceOf(LlmParseError);
  });
});
