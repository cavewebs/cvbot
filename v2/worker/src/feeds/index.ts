import type { AtsKind } from "./url.ts";
import { greenhouseUrl, parseGreenhouse } from "./greenhouse.ts";
import { leverUrl, parseLever } from "./lever.ts";
import { ashbyUrl, parseAshby } from "./ashby.ts";
import type { FetchFn, NormalizedJob } from "./types.ts";

export type { NormalizedJob } from "./types.ts";
export { parseJobUrl } from "./url.ts";

export async function fetchFeed(kind: AtsKind, slug: string, fetchFn: FetchFn = fetch): Promise<NormalizedJob[]> {
  const url = { greenhouse: greenhouseUrl, lever: leverUrl, ashby: ashbyUrl }[kind](encodeURIComponent(slug));
  const res = await fetchFn(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${kind}/${slug} feed: HTTP ${res.status}`); // never treat an error as an empty feed
  const data = await res.json();
  return kind === "greenhouse" ? parseGreenhouse(data, slug) : kind === "lever" ? parseLever(data) : parseAshby(data);
}
