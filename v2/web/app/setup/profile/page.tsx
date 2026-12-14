import { redirect } from "next/navigation";
import type { Profile } from "@cvbot/db/src/types.ts";
import { ActionForm } from "../../../components/ActionForm.tsx";
import { Steps } from "../../../components/Steps.tsx";
import { saveProfile } from "../../../lib/actions.ts";
import { formError, type FormState } from "../../../lib/errors.ts";
import { lines, opt, str } from "../../../lib/forms.ts";
import { getProfile } from "../../../lib/queries.ts";
import { requireUserId } from "../../../lib/session.ts";

async function save(_: FormState, fd: FormData): Promise<FormState> {
  "use server";
  const n = (k: string) => Number(str(fd, k)) || 0;
  const p: Profile = {
    contact: { name: str(fd, "name"), email: str(fd, "email"), phone: opt(fd, "phone"), location: opt(fd, "location") },
    summary: str(fd, "summary"),
    experience: Array.from({ length: n("expCount") }, (_, i) => ({
      employer: str(fd, `exp.${i}.employer`),
      title: str(fd, `exp.${i}.title`),
      location: opt(fd, `exp.${i}.location`),
      start: str(fd, `exp.${i}.start`),
      end: opt(fd, `exp.${i}.end`),
      bullets: lines(fd, `exp.${i}.bullets`),
    })).filter((e) => e.employer || e.title),
    education: Array.from({ length: n("eduCount") }, (_, i) => ({
      institution: str(fd, `edu.${i}.institution`),
      qualification: str(fd, `edu.${i}.qualification`),
      start: opt(fd, `edu.${i}.start`),
      end: opt(fd, `edu.${i}.end`),
    })).filter((e) => e.institution || e.qualification),
    skills: lines(fd, "skills"),
    certifications: lines(fd, "certifications"),
    links: lines(fd, "links").map((l) => {
      const [label, ...url] = l.split("|");
      return { label: label.trim(), url: url.join("|").trim() };
    }),
  };
  try {
    await saveProfile(p);
  } catch (e) {
    return formError(e);
  }
  redirect("/setup/preferences");
}

const Field = ({ name, label, value, hint }: { name: string; label: string; value?: string; hint?: string }) => (
  <>
    <label htmlFor={name}>{label}</label>
    <input id={name} name={name} type="text" defaultValue={value ?? ""} />
    {hint && <p className="hint">{hint}</p>}
  </>
);

export default async function ProfileStep() {
  const row = await getProfile(await requireUserId());
  if (!row) redirect("/setup/cv");
  const p = row.data;
  const exp: Profile["experience"] = [...p.experience, { employer: "", title: "", start: "", bullets: [] }];
  const edu: Profile["education"] = [...p.education, { institution: "", qualification: "" }];
  return (
    <>
      <Steps current="profile" />
      <h1>Check your profile</h1>
      <p>This is what we read from your CV. Correct anything that's wrong: applications only ever use what's here.</p>
      <ActionForm action={save} submit="Save profile">
        <fieldset>
          <legend>Contact</legend>
          <Field name="name" label="Full name" value={p.contact.name} />
          <Field name="email" label="Email" value={p.contact.email} />
          <Field name="phone" label="Phone" value={p.contact.phone} />
          <Field name="location" label="Location" value={p.contact.location} />
        </fieldset>
        <label htmlFor="summary">Summary</label>
        <textarea id="summary" name="summary" rows={4} defaultValue={p.summary} />
        <input type="hidden" name="expCount" value={exp.length} />
        {exp.map((e, i) => (
          <fieldset key={i}>
            <legend>{i < p.experience.length ? `Role ${i + 1}` : "Add a role"}</legend>
            <Field name={`exp.${i}.title`} label="Job title" value={e.title} />
            <Field name={`exp.${i}.employer`} label="Employer" value={e.employer} />
            <Field name={`exp.${i}.location`} label="Location" value={e.location} />
            <Field name={`exp.${i}.start`} label="Start (YYYY-MM)" value={e.start} />
            <Field name={`exp.${i}.end`} label="End (YYYY-MM)" value={e.end} hint="Leave empty if this is your current role." />
            <label htmlFor={`exp.${i}.bullets`}>Achievements (one per line)</label>
            <textarea id={`exp.${i}.bullets`} name={`exp.${i}.bullets`} rows={4} defaultValue={e.bullets.join("\n")} />
          </fieldset>
        ))}
        <input type="hidden" name="eduCount" value={edu.length} />
        {edu.map((e, i) => (
          <fieldset key={i}>
            <legend>{i < p.education.length ? `Education ${i + 1}` : "Add education"}</legend>
            <Field name={`edu.${i}.qualification`} label="Qualification" value={e.qualification} />
            <Field name={`edu.${i}.institution`} label="Institution" value={e.institution} />
            <Field name={`edu.${i}.start`} label="Start" value={e.start} />
            <Field name={`edu.${i}.end`} label="End" value={e.end} />
          </fieldset>
        ))}
        <label htmlFor="skills">Skills (one per line)</label>
        <textarea id="skills" name="skills" rows={4} defaultValue={p.skills.join("\n")} />
        <label htmlFor="certifications">Certifications (one per line)</label>
        <textarea id="certifications" name="certifications" rows={3} defaultValue={p.certifications.join("\n")} />
        <label htmlFor="links">Links (one per line, as Label | URL)</label>
        <textarea id="links" name="links" rows={3} defaultValue={p.links.map((l) => `${l.label} | ${l.url}`).join("\n")} />
      </ActionForm>
    </>
  );
}
