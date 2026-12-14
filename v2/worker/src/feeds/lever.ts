import { stripHtml } from "./html.ts";
import { isRemote, type NormalizedJob } from "./types.ts";

export function parseLever(data: any): NormalizedJob[] {
  return (data ?? []).map((j: any) => ({
    externalId: j.id,
    title: j.text,
    location: j.categories?.location ?? "",
    remote: j.workplaceType === "remote" || isRemote(j.categories?.location, j.text),
    description: stripHtml(`${j.description ?? ""}${j.additional ?? ""}`),
    applyUrl: j.hostedUrl,
  }));
}

export const leverUrl = (slug: string) => `https://api.lever.co/v0/postings/${slug}?mode=json`;
