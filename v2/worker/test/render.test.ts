import { afterAll, describe, expect, it } from "vitest";
import { Profile } from "@cvbot/db/src/types.ts";
import { closeBrowser, getBrowser, readFile, renderCvPdf, storeFile } from "../src/render.ts";
import { extractText } from "../src/profile.ts";

afterAll(closeBrowser);

const profile = (name: string) =>
  Profile.parse({ contact: { name, email: "ada@example.com", location: "London" } });
const cv = "Engineer.\n\nEXPERIENCE\nDev | Acme | 2020 - Present\n- Built things & more <b>x</b>";

describe("render", () => {
  it("renders a pdf", async () => {
    const pdf = await renderCvPdf(profile("Ada Lovelace"), cv);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    const text = await extractText(pdf, "application/pdf");
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("EXPERIENCE");
  });

  it("escapes html in profile and cvText", async () => {
    const pdf = await renderCvPdf(profile("<img src=x onerror=alert(1)>"), cv);
    const text = await extractText(pdf, "application/pdf");
    expect(text).toContain("<img src=x onerror=alert(1)>");
    expect(text).toContain("<b>x</b>");
  });

  it("keeps script and remote-image markup inert", async () => {
    const pdf = await renderCvPdf(profile("Ada"), "<script>alert(1)</script>\n<img src=http://127.0.0.1:1/x>");
    const text = await extractText(pdf, "application/pdf");
    expect(text).toContain("<script>alert(1)</script>");
    expect(text).toContain("<img src=http://127.0.0.1:1/x>");
  });

  it("recovers after the shared browser dies", async () => {
    await (await getBrowser()).close();
    const pdf = await renderCvPdf(profile("Ada"), cv);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("stores and reads files locally, rejects traversal", async () => {
    const key = `test/${Date.now()}.txt`;
    await storeFile(key, Buffer.from("hi"), "text/plain");
    expect((await readFile(key)).toString()).toBe("hi");
    for (const bad of ["../x", "a/../../x", "/etc/passwd", "a b"]) {
      await expect(storeFile(bad, Buffer.from("x"), "text/plain")).rejects.toThrow();
      await expect(readFile(bad)).rejects.toThrow();
    }
  });
});
