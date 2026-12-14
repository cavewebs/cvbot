import { redirect } from "next/navigation";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { Steps } from "../../../components/Steps.tsx";
import { savePreferences } from "../../../lib/actions.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { commas, str } from "../../../lib/forms.ts";
import { getPreferences } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

async function save(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  try {
    await savePreferences({
      keywords: commas(fd, "keywords"),
      locations: commas(fd, "locations"),
      remoteOk: fd.get("remoteOk") === "on",
      seniority: str(fd, "seniority") || null,
      excludedCompanies: commas(fd, "excludedCompanies"),
    });
  } catch (e) {
    return formError(e);
  }
  redirect("/setup/answers");
}

export default async function PreferencesStep() {
  const p = await getPreferences(await requireUserId());
  return (
    <>
      <Steps current="preferences" />
      <h1>What are you looking for?</h1>
      <ActionForm action={save} submit="Save preferences">
        <label htmlFor="keywords">Job titles or keywords (comma-separated)</label>
        <input id="keywords" name="keywords" type="text" defaultValue={p?.keywords.join(", ")} />
        <label htmlFor="locations">Locations (comma-separated)</label>
        <input id="locations" name="locations" type="text" defaultValue={p?.locations.join(", ")} />
        <label className="inline">
          <input name="remoteOk" type="checkbox" defaultChecked={p?.remoteOk ?? true} /> Remote roles are fine
        </label>
        <label htmlFor="seniority">Seniority</label>
        <select id="seniority" name="seniority" defaultValue={p?.seniority ?? ""}>
          <option value="">Any</option>
          <option value="junior">Junior</option>
          <option value="mid">Mid-level</option>
          <option value="senior">Senior</option>
          <option value="lead">Lead or principal</option>
        </select>
        <label htmlFor="excludedCompanies">Companies to never apply to (comma-separated)</label>
        <input id="excludedCompanies" name="excludedCompanies" type="text" defaultValue={p?.excludedCompanies.join(", ")} />
      </ActionForm>
    </>
  );
}
