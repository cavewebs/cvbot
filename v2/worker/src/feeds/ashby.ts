import { stripHtml } from "./html.ts";
import { isRemote, type NormalizedJob } from "./types.ts";

export function parseAshby(data: any): NormalizedJob[] {
  if (!Array.isArray(data?.jobs)) throw new Error("ashby feed: unexpected payload");
  return data.jobs
    .filter((j: any) => j.isListed !== false)
    .map((j: any) => ({
      externalId: j.id,
      title: j.title,
      location: j.location ?? "",
      remote: j.isRemote === true || isRemote(j.location, j.title),
      description: stripHtml(j.descriptionHtml ?? j.descriptionPlain ?? ""),
      applyUrl: j.applyUrl ?? `${j.jobUrl}/application`, // the form, not the posting page
    }));
}

export const ashbyUrl = (slug: string) => `https://api.ashbyhq.com/posting-api/job-board/${slug}`;
