import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { Profile } from "@cvbot/db/src/types.ts";
import { LlmRefusal, setLlm, structured, type Llm } from "../src/llm.ts";
import { extractProfile, extractText, UnreadableCv } from "../src/profile.ts";

const cv = (f: string) => readFileSync(`${import.meta.dirname}/fixtures/cv/${f}`);
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

afterEach(() => setLlm(null));

describe("extractText", () => {
  it("extracts text from pdf and docx", async () => {
    expect(await extractText(cv("sample.pdf"), PDF)).toContain("Jane Q. Developer");
    expect(await extractText(cv("sample.docx"), DOCX)).toContain("Jane Q. Developer");
  });
  it("rejects a file with no extractable text", async () => {
    await expect(extractProfile(cv("scanned.pdf"), PDF)).rejects.toBeInstanceOf(UnreadableCv);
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
    const { setClient } = await import("../src/llm.ts");
    setClient(stub({ stop_reason: "refusal", parsed_output: null }));
    await expect(structured({ model: "fast", system: "s", user: "u", schema })).rejects.toBeInstanceOf(LlmRefusal);
  });
  it("throws LlmParseError when parsed_output is null", async () => {
    const { setClient, LlmParseError } = await import("../src/llm.ts");
    setClient(stub({ stop_reason: "end_turn", parsed_output: null }));
    await expect(structured({ model: "fast", system: "s", user: "u", schema })).rejects.toBeInstanceOf(LlmParseError);
  });
});
