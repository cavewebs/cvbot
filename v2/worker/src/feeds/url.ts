export type AtsKind = "greenhouse" | "lever" | "ashby";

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
