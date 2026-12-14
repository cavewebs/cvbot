import { stripHtml } from "./html.ts";
import { isRemote, type FetchFn, type NormalizedJob } from "./types.ts";

export function parseGreenhouse(data: any, slug: string): NormalizedJob[] {
  if (!Array.isArray(data?.jobs)) throw new Error("greenhouse feed: unexpected payload");
  return data.jobs.map((j: any) => ({
    externalId: String(j.id),
    title: j.title,
    location: j.location?.name ?? "",
    remote: isRemote(j.location?.name, j.title),
    description: stripHtml(j.content ?? ""),
    // hosted-board URL, not absolute_url: many companies point that at their own site
    applyUrl: `https://job-boards.greenhouse.io/${slug}/jobs/${j.id}`,
  }));
}

export const greenhouseUrl = (slug: string) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`;
export type { FetchFn };
