import { notFound } from "next/navigation";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { setManualStatus, submitAnswers } from "../../../lib/actions.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { str } from "../../../lib/forms.ts";
import { day, STATUS } from "../../../lib/labels.ts";
import { getApplication } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

const NOTICES: Record<string, string> = { reprepare: "Re-preparing with your updated profile." };
const OUTCOMES = ["interview", "offer", "rejected"] as const;

async function saveOutcome(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  try {
    await setManualStatus(str(fd, "id"), str(fd, "outcome") as (typeof OUTCOMES)[number]);
  } catch (e) {
    return formError(e);
  }
  return { message: "Saved." };
}

async function answer(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("a.") && typeof v === "string") answers[k.slice(2)] = v;
  try {
    await submitAnswers(str(fd, "id"), answers);
  } catch (e) {
    return formError(e);
  }
  return { message: "Thanks. We'll use these answers and prepare the application again." };
}

// R9: text from the model or the employer is shown as plain text only.
export default async function ApplicationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const [{ id }, { notice }] = await Promise.all([params, searchParams]);
  const row = await getApplication(await requireUserId(), id);
  if (!row) notFound();
  const { app } = row;
  const c = app.content;
  const fields = new Map((app.formSpec?.fields ?? []).map((f) => [f.id, f]));
  return (
    <>
      <h1>{row.title} at {row.company}</h1>
      {notice && NOTICES[notice] && <p role="status" className="notice">{NOTICES[notice]}</p>}
      <p>Status: <strong>{STATUS[app.status]}</strong>{app.reason ? ` (${app.reason})` : ""} · {day(app.submittedAt ?? app.createdAt)}</p>
      {app.status === "ready_for_review" && <p><a href={`/review/${app.id}`}>Review and approve this application</a></p>}

      {app.status === "needs_input" && c?.unanswered?.length ? (
        <section aria-labelledby="needs">
          <h2 id="needs">The form asks something we can't answer for you</h2>
          <ActionForm action={answer} submit="Send answers">
            <input type="hidden" name="id" value={app.id} />
            {c.unanswered.map((u) => {
              const opts = fields.get(u.id)?.options;
              const name = `a.${u.id}`;
              return (
                <div key={u.id}>
                  <label htmlFor={name}>{u.label}</label>
                  {opts?.length ? (
                    <select id={name} name={name} required defaultValue="">
                      <option value="" disabled>Choose…</option>
                      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <textarea id={name} name={name} rows={2} required />
                  )}
                </div>
              );
            })}
          </ActionForm>
        </section>
      ) : null}

      <section aria-labelledby="sent">
        <h2 id="sent">What we prepared</h2>
        {app.cvPdfKey ? <p><a href={`/files/${app.id}/cv`}>Tailored CV (PDF)</a></p> : <p>No CV PDF yet.</p>}
        {c?.coverLetter && (
          <>
            <h3>Cover letter</h3>
            <p className="prose">{c.coverLetter}</p>
          </>
        )}
        {c && Object.keys(c.answers).length > 0 && (
          <>
            <h3>Answers</h3>
            <dl>
              {Object.entries(c.answers).map(([fid, v]) => (
                <div key={fid}>
                  <dt>{fields.get(fid)?.label ?? fid}</dt>
                  <dd className="prose">{v || "(blank)"}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {app.screenshotKey && (
          <>
            <h3>Confirmation page</h3>
            <img className="shot" src={`/files/${app.id}/screenshot`} alt={`Screenshot of the page after applying to ${row.company}`} />
          </>
        )}
      </section>

      <section aria-labelledby="outcome">
        <h2 id="outcome">What happened next?</h2>
        <ActionForm action={saveOutcome} submit="Save">
          <input type="hidden" name="id" value={app.id} />
          <label htmlFor="outcome-select">Outcome</label>
          <select id="outcome-select" name="outcome" defaultValue={app.outcome ?? ""} required>
            <option value="" disabled>Choose…</option>
            {OUTCOMES.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}
          </select>
        </ActionForm>
      </section>
    </>
  );
}
