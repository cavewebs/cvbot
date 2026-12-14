import { redirect } from "next/navigation";
import type { StandingAnswers } from "@cvbot/db/src/types.ts";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { Steps } from "../../../components/Steps.tsx";
import { saveStandingAnswers } from "../../../lib/actions.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { opt, yesNo } from "../../../lib/forms.ts";
import { getProfile } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

const DEMOGRAPHICS = [
  ["gender", "Gender"],
  ["race", "Race or ethnicity"],
  ["veteran", "Veteran status"],
  ["disability", "Disability status"],
  ["sexualOrientation", "Sexual orientation"],
] as const;

async function save(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const userId = await requireUserId();
  const prev = (await getProfile(userId))?.standingAnswers;
  const a: StandingAnswers = {
    workAuthorization: opt(fd, "workAuthorization"),
    needsSponsorship: yesNo(fd, "needsSponsorship"),
    noticePeriod: opt(fd, "noticePeriod"),
    salaryExpectation: opt(fd, "salaryExpectation"),
    willingToRelocate: yesNo(fd, "willingToRelocate"),
    pronouns: opt(fd, "pronouns"),
    demographics: Object.fromEntries(DEMOGRAPHICS.map(([k]) => [k, opt(fd, `demo.${k}`)])),
    other: prev?.other ?? {},
  };
  try {
    await saveStandingAnswers(a);
  } catch (e) {
    return formError(e);
  }
  redirect("/setup/mode");
}

const YesNo = ({ name, label, value }: { name: string; label: string; value?: boolean }) => (
  <>
    <label htmlFor={name}>{label}</label>
    <select id={name} name={name} defaultValue={value === undefined ? "" : value ? "yes" : "no"}>
      <option value="">Not set (I'll be asked)</option>
      <option value="yes">Yes</option>
      <option value="no">No</option>
    </select>
  </>
);

export default async function AnswersStep() {
  const row = await getProfile(await requireUserId());
  if (!row) redirect("/setup/cv");
  const a = row.standingAnswers;
  const text = (name: keyof StandingAnswers, label: string, hint?: string) => (
    <>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type="text" defaultValue={(a[name] as string | undefined) ?? ""} />
      {hint && <p className="hint">{hint}</p>}
    </>
  );
  return (
    <>
      <Steps current="answers" />
      <h1>Standing answers</h1>
      <p>Most application forms ask these. Answer once and we use them on every form; anything left empty is asked when a form needs it.</p>
      <ActionForm action={save} submit="Save answers">
        {text("workAuthorization", "Where are you authorised to work?", "For example: UK (citizen), US (needs visa).")}
        <YesNo name="needsSponsorship" label="Do you need visa sponsorship?" value={a.needsSponsorship} />
        {text("noticePeriod", "Notice period", "For example: 1 month.")}
        {text("salaryExpectation", "Salary expectation")}
        <YesNo name="willingToRelocate" label="Willing to relocate?" value={a.willingToRelocate} />
        {text("pronouns", "Pronouns")}
        <fieldset>
          <legend>Voluntary equal-opportunity questions</legend>
          <p className="hint">Leave empty to answer "Decline to answer".</p>
          {DEMOGRAPHICS.map(([k, label]) => (
            <div key={k}>
              <label htmlFor={`demo.${k}`}>{label}</label>
              <input id={`demo.${k}`} name={`demo.${k}`} type="text" defaultValue={a.demographics?.[k] ?? ""} placeholder="Decline to answer" />
            </div>
          ))}
        </fieldset>
      </ActionForm>
    </>
  );
}
