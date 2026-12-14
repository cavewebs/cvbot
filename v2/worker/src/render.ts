import { mkdir, readFile as fsRead, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { Profile } from "@cvbot/db/src/types.ts";
import { chromium, type Browser } from "playwright";
import { cvHtml } from "./templates/cv.html.ts";

let browser: Promise<Browser> | undefined;
export const getBrowser = () =>
  (browser ??= chromium.launch({ headless: true }).then(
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

const DATA_DIR = resolve(import.meta.dirname, "../../.data");
const KEY = /^[a-z0-9][a-z0-9/_.-]*$/i;

function assertKey(key: string) {
  if (!KEY.test(key) || key.split("/").includes("..")) throw new Error(`invalid storage key: ${key}`);
}

function localPath(key: string) {
  assertKey(key);
  const p = resolve(DATA_DIR, key);
  if (!p.startsWith(DATA_DIR + sep)) throw new Error(`invalid storage key: ${key}`);
  return p;
}

let s3: S3Client | undefined;
function bucket() {
  if (!process.env.BUCKET_ENDPOINT) return null;
  for (const v of ["BUCKET_NAME", "BUCKET_ACCESS_KEY", "BUCKET_SECRET_KEY"])
    if (!process.env[v]) throw new Error(`BUCKET_ENDPOINT is set but ${v} is missing`);
  s3 ??= new S3Client({
    endpoint: process.env.BUCKET_ENDPOINT,
    region: process.env.BUCKET_REGION || "auto",
    forcePathStyle: true,
    credentials: { accessKeyId: process.env.BUCKET_ACCESS_KEY!, secretAccessKey: process.env.BUCKET_SECRET_KEY! },
  });
  return { s3, Bucket: process.env.BUCKET_NAME! };
}

export async function storeFile(key: string, body: Buffer, contentType: string): Promise<void> {
  const b = bucket();
  assertKey(key);
  if (b) { await b.s3.send(new PutObjectCommand({ Bucket: b.Bucket, Key: key, Body: body, ContentType: contentType })); return; }
  const p = localPath(key);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, body);
}

export async function readFile(key: string): Promise<Buffer> {
  const b = bucket();
  assertKey(key);
  if (b) {
    const r = await b.s3.send(new GetObjectCommand({ Bucket: b.Bucket, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  return fsRead(localPath(key));
}
