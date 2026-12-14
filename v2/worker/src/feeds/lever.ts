import { stripHtml } from "./html.ts";
import { isRemote, type NormalizedJob } from "./types.ts";

export function parseLever(data: any): NormalizedJob[] {
  if (!Array.isArray(data)) throw new Error("lever feed: unexpected payload");
  return data.map((j: any) => ({
    externalId: j.id,
    title: j.text,
    location: j.categories?.location ?? "",
    remote: j.workplaceType === "remote" || isRemote(j.categories?.location, j.text),
    description: stripHtml(
      [
        j.descriptionPlain ?? j.description,
        ...(j.lists ?? []).map((l: any) => `${l.text}\n${l.content}`),
        j.additionalPlain ?? j.additional,
      ].filter(Boolean).join("\n\n"),
    ),
    applyUrl: j.applyUrl ?? `${j.hostedUrl}/apply`, // the form, not the posting page (which has no file input)
  }));
}

export const leverUrl = (slug: string) => `https://api.lever.co/v0/postings/${slug}?mode=json`;
