import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "../../auth.ts";
import { bypassEnabled } from "../../lib/auth-rules.ts";

const ERRORS: Record<string, string> = {
  AccessDenied: "That email address isn't on the list of people who can sign in yet.",
  CredentialsSignin: "That email address isn't on the list of people who can sign in yet.",
  Verification: "That sign-in link has expired or was already used. Ask for a new one.",
};

async function start(provider: "resend" | "e2e", fd: FormData) {
  try {
    await signIn(provider, { email: String(fd.get("email") ?? ""), redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) redirect(`/signin?error=${encodeURIComponent(e.type)}`);
    throw e; // includes Next's redirect
  }
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { error, sent } = await searchParams;
  return (
    <>
      <h1>Sign in</h1>
      {sent && <p role="status" className="notice">Check your email for a sign-in link.</p>}
      {error && <p role="alert" className="error">{ERRORS[error] ?? "Sign-in didn't work. Try again."}</p>}
      <form action={async (fd) => { "use server"; await start("resend", fd); }}>
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <p className="hint">We'll email you a link. No password needed.</p>
        <button type="submit">Email me a sign-in link</button>
      </form>
      {bypassEnabled() && (
        <form action={async (fd) => { "use server"; await start("e2e", fd); }} aria-label="Test sign-in">
          <h2>Test sign-in</h2>
          <label htmlFor="e2e-email">Test email</label>
          <input id="e2e-email" name="email" type="email" required />
          <button type="submit">Sign in for tests</button>
        </form>
      )}
    </>
  );
}
