import { redirect } from "next/navigation";
import { ActionForm } from "../../components/ActionForm.tsx";
import { addJobLink, prepareApplication } from "../../lib/actions.ts";
import type { FormState } from "../../lib/errors.ts";
import { str } from "../../lib/forms.ts";
import { STATUS } from "../../lib/labels.ts";
import { getJob, getProfile, listApplications, listNewMatches } from "../../lib/queries.ts";
import { requireUserId } from "../../lib/session.ts";

async function prepare(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const r = await prepareApplication(str(fd, "jobId"));
  if ("error" in r) return { error: r.error };
  redirect(`/applications/${r.id}`);
}

async function addLink(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const r = await addJobLink(str(fd, "url"));
  if ("error" in r) return { error: r.error };
  redirect(`/feed?added=${r.jobId}`);
}

function PrepareButton({ jobId, title }: { jobId: string; title: string }) {
  return (
    <ActionForm action={prepare} submit="Prepare application" aria-label={`Prepare application: ${title}`}>
      <input type="hidden" name="jobId" value={jobId} />
    </ActionForm>
  );
}

export default async function Feed({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const userId = await requireUserId();
  if (!(await getProfile(userId))) redirect("/setup/cv");
  const { added } = await searchParams;
  const [matches, waiting, job] = await Promise.all([
    listNewMatches(userId),
    listApplications(userId, ["ready_for_review", "needs_input", "needs_tap"]),
    added ? getJob(added) : null,
  ]);
  return (
    <>
      <h1>Matches</h1>
      {waiting.length > 0 && (
        <section aria-labelledby="waiting">
          <h2 id="waiting">Waiting for you</h2>
          <ul>
            {waiting.map((a) => (
              <li key={a.id}>
                <a href={a.status === "ready_for_review" ? `/review/${a.id}` : `/applications/${a.id}`}>
                  {a.title} at {a.company}
                </a>{" "}
                — {STATUS[a.status]}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="paste">
        <h2 id="paste">Apply to a specific job</h2>
        {job && (
          <div className="notice-box">
            <p role="status" className="notice">Added: {job.title} at {job.company}</p>
            <PrepareButton jobId={job.id} title={job.title} />
          </div>
        )}
        <ActionForm action={addLink} submit="Add job">
          <label htmlFor="url">Job link (Greenhouse, Lever or Ashby)</label>
          <input id="url" name="url" type="url" required placeholder="https://jobs.lever.co/company/…" />
        </ActionForm>
      </section>
      <section aria-labelledby="new">
        <h2 id="new">New matches</h2>
        {matches.length === 0 ? (
          <p>No new matches yet. We check job boards every 6 hours.</p>
        ) : (
          <ul className="cards">
            {matches.map((m) => (
              <li key={m.jobId}>
                <h3>{m.title}</h3>
                <p>{m.company}{m.location ? ` · ${m.location}` : ""} · Match score {m.score}</p>
                {m.reason && <p className="hint">{m.reason}</p>}
                <PrepareButton jobId={m.jobId} title={m.title} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
