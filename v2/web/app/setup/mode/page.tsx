import { redirect } from "next/navigation";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { Steps } from "../../../components/Steps.tsx";
import { setMode } from "../../../lib/actions.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { str } from "../../../lib/forms.ts";
import { getPreferences } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

const CONSENT =
  "Auto-apply will send applications in your name, with your tailored CV and answers, without showing you each one first. You'll get a daily email of everything sent. You can switch to reviewing each application at any time.";

async function save(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const mode = str(fd, "mode") === "auto" ? "auto" : "review";
  try {
    await setMode(mode, Number(str(fd, "cap")), Number(str(fd, "minScore")), fd.get("consent") === "on");
  } catch (e) {
    return formError(e);
  }
  redirect("/feed");
}

export default async function ModeStep() {
  const p = await getPreferences(await requireUserId());
  const mode = p?.mode ?? "auto";
  return (
    <>
      <Steps current="mode" />
      <h1>How should applications be sent?</h1>
      <ActionForm action={save} submit="Save and see matches">
        <fieldset>
          <legend>Mode</legend>
          <label className="inline">
            <input type="radio" name="mode" value="auto" defaultChecked={mode === "auto"} />
            <span><strong>Auto-apply</strong>: apply to my best matches each day without asking.</span>
          </label>
          <div className="consent">
            <p id="consent-copy">{CONSENT}</p>
            <label className="inline">
              <input type="checkbox" name="consent" aria-describedby="consent-copy" /> I agree (needed for auto-apply)
            </label>
          </div>
          <label className="inline">
            <input type="radio" name="mode" value="review" defaultChecked={mode === "review"} />
            <span><strong>Review each</strong>: prepare applications, and I approve each one before it's sent.</span>
          </label>
        </fieldset>
        <label htmlFor="cap">Most applications per day</label>
        <input id="cap" name="cap" type="number" min={1} max={50} defaultValue={p?.dailyCap ?? 10} required />
        <label htmlFor="minScore">Minimum match score (0–100)</label>
        <input id="minScore" name="minScore" type="number" min={0} max={100} defaultValue={p?.minScore ?? 75} required />
      </ActionForm>
    </>
  );
}
