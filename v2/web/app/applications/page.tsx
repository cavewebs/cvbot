import { day, STATUS } from "../../lib/labels.ts";
import { listApplications } from "../../lib/queries.ts";
import { requireUserId } from "../../lib/session.ts";

export default async function Applications() {
  const apps = await listApplications(await requireUserId());
  return (
    <>
      <h1>Applications</h1>
      {apps.length === 0 ? (
        <p>No applications yet. <a href="/feed">See your matches</a>.</p>
      ) : (
        <table>
          <caption className="hint">Newest first</caption>
          <thead>
            <tr><th scope="col">Company</th><th scope="col">Title</th><th scope="col">Status</th><th scope="col">Date</th></tr>
          </thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id}>
                <td>{a.company}</td>
                <td><a href={`/applications/${a.id}`}>{a.title}</a></td>
                <td>{STATUS[a.status]}{a.outcome ? ` · ${a.outcome}` : ""}</td>
                <td>{day(a.submittedAt ?? a.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
