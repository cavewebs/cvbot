import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { applications, db } from "@cvbot/db";
import { sessionUserId } from "../../../../lib/session.ts";
import { readFile } from "../../../../lib/worker.ts";

const KINDS = { cv: "application/pdf", screenshot: "image/png" } as const;

/** Serves an application's CV PDF or screenshot to its owner only; storage keys never leave the server. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const userId = await sessionUserId();
  const notFound = () => new Response("Not found", { status: 404 });
  if (!userId || !z.uuid().safeParse(id).success || !Object.hasOwn(KINDS, kind)) return notFound();
  const [app] = await db()
    .select({ cv: applications.cvPdfKey, screenshot: applications.screenshotKey })
    .from(applications)
    .where(and(eq(applications.id, id), eq(applications.userId, userId)));
  const key = app?.[kind as keyof typeof KINDS];
  if (!key) return notFound();
  let body: Buffer;
  try {
    body = await readFile(key);
  } catch {
    return notFound();
  }
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": KINDS[kind as keyof typeof KINDS],
      "content-disposition": "inline",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
