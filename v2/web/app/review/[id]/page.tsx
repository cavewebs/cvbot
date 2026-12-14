import { diffWords } from "diff";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { approveApplication } from "../../../lib/actions.ts";
import { editableLines, originalText, tailoredText, withEdits } from "../../../lib/cv.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { STATUS } from "../../../lib/labels.ts";
import { getApplication, getProfile } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

// R9: everything below that came from the model or the employer is rendered as plain text, never as HTML.

async function approve(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const id = String(fd.get("id") ?? "");
  const row = await getApplication(await requireUserId(), id);
  if (!row?.app.content) return { error: "Application not found." };
  const old = row.app.content;
  const edits = new Map<number, string>();
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    if (k.startsWith("cv.")) edits.set(Number(k.slice(3)), v);
    if (k.startsWith("a.")) answers[k.slice(2)] = v;
  }
  let r: Awaited<ReturnType<typeof approveApplication>>;
  try {
    r = await approveApplication(id, String(fd.get("preparedAt") ?? ""), { ...old, cvText: withEdits(old.cvText, edits), coverLetter: fd.has("letter") ? String(fd.get("letter")) : old.coverLetter, answers });
  } catch (e) {
    return formError(e);
  }
  redirect(r.status === "preparing" ? `/applications/${id}?notice=reprepare` : "/applications");
}

export default async function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUserId();
  const row = await getApplication(userId, id);
  if (!row) notFound();
  const { app } = row;
  if (app.status !== "ready_for_review" || !app.content) {
    return (
      <>
        <h1>{row.title} at {row.company}</h1>
        <p>This application is {STATUS[app.status].toLowerCase()}, not waiting for review. <a href={`/applications/${app.id}`}>See its details</a>.</p>
      </>
    );
  }
  const profile = (await getProfile(userId))?.data;
  const c = app.content;
  const parts = profile ? diffWords(originalText(profile), tailoredText(c.cvText)) : [];
  const fields = new Map((app.formSpec?.fields ?? []).map((f) => [f.id, f]));
  return (
    <>
      <h1>Review: {row.title} at {row.company}</h1>
      <p>Check what will be sent in your name. Edit anything you want to say differently, then approve.</p>

      <section aria-labelledby="diff">
        <h2 id="diff">Changes to your CV</h2>
        <p className="hint">Your original summary and bullet points, with words removed <del>struck through</del> and words added <ins>highlighted</ins>.</p>
        <p className="diff prose">
          {parts.map((p, i) => (p.added ? <ins key={i}>{p.value}</ins> : p.removed ? <del key={i}>{p.value}</del> : <span key={i}>{p.value}</span>))}
        </p>
        <p><a href={`/files/${app.id}/cv`}>Open the tailored CV (PDF)</a></p>
      </section>

      <ActionForm action={approve} submit="Approve and send">
        <input type="hidden" name="id" value={app.id} />
        <input type="hidden" name="preparedAt" value={app.preparedAt?.toISOString() ?? ""} />
        <fieldset>
          <legend>Tailored CV text</legend>
          {editableLines(c.cvText).map((l, n) => (
            <div key={l.index}>
              <label htmlFor={`cv.${l.index}`}>{l.kind === "summary" ? "Summary" : `Bullet point ${n}`}</label>
              <textarea id={`cv.${l.index}`} name={`cv.${l.index}`} rows={l.kind === "summary" ? 4 : 2} defaultValue={l.text} />
            </div>
          ))}
        </fieldset>
        {c.coverLetter !== undefined && (
          <>
            <label htmlFor="letter">Cover letter</label>
            <textarea id="letter" name="letter" rows={12} defaultValue={c.coverLetter} />
          </>
        )}
        <fieldset>
          <legend>Answers to the form's questions</legend>
          {Object.keys(c.answers).length === 0 && <p>This form has no other questions.</p>}
          {Object.entries(c.answers).map(([fid, value]) => {
            const f = fields.get(fid);
            const name = `a.${fid}`;
            return (
              <div key={fid}>
                <label htmlFor={name}>{f?.label ?? fid}</label>
                {f?.options?.length ? (
                  <select id={name} name={name} defaultValue={value}>
                    <option value="">(leave blank)</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <textarea id={name} name={name} rows={2} defaultValue={value} />
                )}
              </div>
            );
          })}
        </fieldset>
      </ActionForm>
    </>
  );
}
