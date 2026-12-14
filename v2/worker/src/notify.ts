import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { applications, companies, db, jobs, users } from "@cvbot/db";

export type Mail = { to: string; subject: string; html: string; text: string };
export type Sender = (m: Mail) => Promise<void>;

const DAY = 86_400_000;
const DIGEST_HOUR_UTC = 8;

/** Resend over plain fetch; a missing key or sender is a configuration error, never a silent skip. */
const resendSender: Sender = async (m) => {
  const key = process.env.AUTH_RESEND_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("email is not configured: set AUTH_RESEND_KEY and EMAIL_FROM");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000), // a hung call would hold the digest guard, or the open page and host slot via onChallenge
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
  });
  if (!res.ok) throw new Error(`Resend rejected the email: ${res.status}`);
};

let sender: Sender | null = null;
/** Tests inject a fake; null restores Resend. */
export const setSender = (s: Sender | null) => { sender = s; };
const send = (m: Mail) => (sender ?? resendSender)(m);

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** PUBLIC_URL without trailing slashes; read per call so tests and deploys can set it late. */
function link(path: string) {
  const base = process.env.PUBLIC_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("PUBLIC_URL is not set");
  return `${base}${path}`;
}

type Section = { title: string; items: { text: string; href?: string }[] };

function render(sections: Section[], intro: string) {
  const text = [intro, ...sections.map((s) => `${s.title}\n${s.items.map((i) => `- ${i.text}${i.href ? `: ${i.href}` : ""}`).join("\n")}`)].join("\n\n");
  const html =
    `<p>${esc(intro)}</p>` +
    sections
      .map(
        (s) =>
          `<h3>${esc(s.title)}</h3><ul>${s.items
            .map((i) => `<li>${i.href ? `<a href="${esc(i.href)}">${esc(i.text)}</a>` : esc(i.text)}</li>`)
            .join("")}</ul>`,
      )
      .join("");
  return { html, text };
}

/** Daily digest of applications whose status changed since `since` (R31). Returns false and sends nothing when empty. */
export async function sendDigest(userId: string, since: Date, now: Date = new Date()): Promise<boolean> {
  const [user] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!user) return false;
  const rows = await db()
    .select({ a: applications, company: companies.name, title: jobs.title })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(and(eq(applications.userId, userId), or(gt(applications.updatedAt, since), gt(applications.submittedAt, since))))
    .orderBy(applications.updatedAt);

  const by = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f);
  const label = (r: (typeof rows)[number]) => `${r.company}: ${r.title}`;
  const skipped = new Map<string, number>();
  for (const r of by((r) => r.a.status === "skipped" && r.a.reason !== "dry-run")) {
    const reason = !r.a.reason ? "unknown" : r.a.reason.startsWith("error:") ? "error" : r.a.reason;
    skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  }

  const sections: Section[] = [
    { title: "Submitted", items: by((r) => r.a.status === "submitted" && !!r.a.submittedAt && r.a.submittedAt > since).map((r) => ({ text: label(r) })) },
    { title: "Ready for your review", items: by((r) => r.a.status === "ready_for_review").map((r) => ({ text: label(r), href: link(`/review/${r.a.id}`) })) },
    { title: "Waiting for your answer", items: by((r) => r.a.status === "needs_input").map((r) => ({ text: label(r), href: link(`/applications/${r.a.id}`) })) },
    {
      title: "Waiting for a tap",
      items: by((r) => r.a.status === "needs_tap" && !!r.a.tapToken && !!r.a.tapExpiresAt && r.a.tapExpiresAt > now).map((r) => ({
        text: label(r),
        href: link(`/tap/${r.a.tapToken}`),
      })),
    },
    {
      title: "Check with the employer (we could not confirm these arrived)",
      items: by((r) => r.a.status === "failed" && r.a.reason === "unconfirmed").map((r) => ({ text: label(r) })),
    },
    { title: "Skipped", items: [...skipped].map(([reason, n]) => ({ text: `${reason}: ${n}` })) },
  ].filter((s) => s.items.length > 0);
  if (sections.length === 0) return false;

  const { html, text } = render(sections, "Here is what happened with your applications.");
  await send({ to: user.email, subject: "Your job application update", html, text });
  return true;
}

/** Immediate mail when a submit hits a challenge (R2). Does nothing unless the application still needs the tap. */
export async function sendTapNow(appId: string): Promise<void> {
  const [row] = await db()
    .select({ a: applications, email: users.email, company: companies.name })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.userId))
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(companies, eq(companies.id, jobs.companyId))
    .where(eq(applications.id, appId));
  if (!row || row.a.status !== "needs_tap" || !row.a.tapToken) return;
  const href = link(`/tap/${row.a.tapToken}`);
  const intro = `Your application to ${row.company} needs one tap from you to go through. The link expires in 24 hours.`;
  await send({
    to: row.email,
    subject: `One tap needed: ${row.company.replace(/[\r\n]+/g, " ")} application`,
    text: `${intro}\n\n${href}`,
    html: `<p>${esc(intro)}</p><p><a href="${esc(href)}">Open the page</a></p>`,
  });
}

/** Scheduled tick (R30): digest each user once per day after 08:00 UTC; failures are isolated and retried next tick. */
export async function runDigests(now: Date, digest: (userId: string, since: Date) => Promise<boolean> = sendDigest): Promise<void> {
  const today8 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), DIGEST_HOUR_UTC));
  if (now < today8) return;
  const due = await db()
    .select({ id: users.id, sentAt: users.digestSentAt })
    .from(users)
    .where(or(isNull(users.digestSentAt), lt(users.digestSentAt, today8)));
  for (const u of due) {
    try {
      await digest(u.id, u.sentAt ?? new Date(now.getTime() - DAY));
      await db().update(users).set({ digestSentAt: now }).where(eq(users.id, u.id)); // also when there was nothing to send
    } catch (e) {
      console.error(`digest ${u.id} failed`, e);
    }
  }
}
