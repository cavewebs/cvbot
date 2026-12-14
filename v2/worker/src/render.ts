import type { Profile } from "@cvbot/db/src/types.ts";
import { chromium, type Browser } from "playwright";
import { cvHtml } from "./templates/cv.html.ts";

export { readFile, storeFile } from "./storage.ts";

let browser: Promise<Browser> | undefined;
export const getBrowser = () =>
  (browser ??= chromium.launch({ headless: true, chromiumSandbox: process.env.CHROMIUM_SANDBOX === "1" }).then(
    (b) => { b.on("disconnected", () => { browser = undefined; }); return b; },
    (e) => { browser = undefined; throw e; },
  ));

export async function closeBrowser() {
  const b = browser;
  browser = undefined;
  if (b) await (await b).close().catch(() => {});
}

/** Renders the template with JS off and every network request aborted: inputs are untrusted text. */
export async function renderCvPdf(profile: Profile, cvText: string): Promise<Buffer> {
  const ctx = await (await getBrowser()).newContext({ javaScriptEnabled: false });
  try {
    await ctx.route("**/*", (r) => r.abort());
    const page = await ctx.newPage();
    await page.setContent(cvHtml(profile, cvText), { waitUntil: "load" });
    return Buffer.from(await page.pdf({ format: "A4", printBackground: false }));
  } finally {
    await ctx.close();
  }
}
