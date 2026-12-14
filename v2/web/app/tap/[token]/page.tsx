import { getTap } from "../../../lib/queries.ts";
import { Viewer } from "./viewer.tsx";

export const metadata = { title: "Finish your application · cvbot", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Public (R37): the emailed token is the credential. Until the worker accepts the WebSocket, only company and title show.
export default async function Tap({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tap = await getTap(token);
  if (!tap) {
    return (
      <>
        <h1>Finish your application</h1>
        <p role="status">This link has expired or was already used.</p>
      </>
    );
  }
  return (
    <>
      <h1>{tap.title} at {tap.company}</h1>
      <p>The employer&apos;s form asks for a check that only you can do. We fill in your application for you; you complete the check, and we tell you here when it&apos;s sent.</p>
      <Viewer token={token} />
    </>
  );
}
