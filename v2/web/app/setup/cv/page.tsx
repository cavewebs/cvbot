import { redirect } from "next/navigation";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { Steps } from "../../../components/Steps.tsx";
import { uploadCv } from "../../../lib/actions.ts";
import type { FormState } from "../../../lib/errors.ts";
import { getProfile } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

async function upload(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const r = await uploadCv(fd);
  if ("error" in r) return { error: r.error };
  redirect("/setup/profile");
}

export default async function CvStep() {
  const has = await getProfile(await requireUserId());
  return (
    <>
      <Steps current="cv" />
      <h1>Upload your CV</h1>
      {has && <p>You already have a profile. Uploading again replaces it. <a href="/setup/profile">Edit your profile instead</a>.</p>}
      <ActionForm action={upload} submit="Upload and read my CV">
        <label htmlFor="cv">CV file (PDF or Word .docx, up to 10 MB)</label>
        <input id="cv" name="cv" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required />
        <p className="hint">We read the text and turn it into a profile you can correct. The file itself isn't kept.</p>
      </ActionForm>
    </>
  );
}
