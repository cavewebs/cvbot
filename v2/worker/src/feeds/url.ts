export type AtsKind = "greenhouse" | "lever" | "ashby";

/** Hosts the worker may open an employer page on: the ATS boards parseJobUrl accepts. */
export const ATS_HOSTS: readonly string[] = ["job-boards.greenhouse.io", "boards.greenhouse.io", "jobs.lever.co", "jobs.ashbyhq.com"];

/** True only for an https URL on an ATS host: a job URL from a feed or a user is never trusted to point elsewhere. */
export function isAllowedApplyUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && ATS_HOSTS.includes(u.hostname.toLowerCase()) && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function parseJobUrl(url: string): { kind: AtsKind; slug: string; externalId: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const p = u.pathname.split("/").filter(Boolean);
  const host = u.hostname.toLowerCase();
  if (/^(job-boards|boards)\.greenhouse\.io$/.test(host) && p.length >= 3 && p[1] === "jobs")
    return { kind: "greenhouse", slug: p[0], externalId: p[2] };
  if (host === "jobs.lever.co" && p.length >= 2) return { kind: "lever", slug: p[0], externalId: p[1] };
  if (host === "jobs.ashbyhq.com" && p.length >= 2) return { kind: "ashby", slug: p[0], externalId: p[1] };
  return null;
}
