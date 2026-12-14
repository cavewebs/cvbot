import { eq } from "drizzle-orm";
import Credentials from "next-auth/providers/credentials";
import Resend from "next-auth/providers/resend";
import { db, users } from "@cvbot/db";
import { testEnv, testOnly } from "./test-env.ts";

/** ALLOWED_EMAILS is comma-separated; matching is case-insensitive and trimmed; an empty list allows nobody. */
export function isAllowed(email: string, list = process.env.ALLOWED_EMAILS ?? ""): boolean {
  const e = email.trim().toLowerCase();
  return !!e && list.split(",").some((a) => a.trim().toLowerCase() === e);
}

type Env = { BUILD_ENV?: string; NODE_ENV?: string; E2E_AUTH_BYPASS?: string };
const processEnv = (): Env => {
  const e = testEnv("E2E_AUTH_BYPASS");
  return { BUILD_ENV: e.BUILD_ENV, NODE_ENV: e.NODE_ENV, E2E_AUTH_BYPASS: e.flag };
};

/** R4: only when NODE_ENV is "test" and E2E_AUTH_BYPASS is "1", and never in a production build. */
export const bypassEnabled = (env: Env = processEnv()): boolean =>
  testOnly({ BUILD_ENV: env.BUILD_ENV, NODE_ENV: env.NODE_ENV, flag: env.E2E_AUTH_BYPASS });

/** R4 bypass: signs in an allowed email with no mail sent; creates the user like the email provider would. */
export async function e2eAuthorize(creds: Partial<Record<string, unknown>>): Promise<{ id: string; email: string } | null> {
  const email = String(creds.email ?? "").trim().toLowerCase();
  if (!isAllowed(email)) return null;
  await db().insert(users).values({ email }).onConflictDoNothing({ target: users.email });
  const [u] = await db().select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email));
  return u;
}

export function providers(env: Env = processEnv()) {
  const list = [Resend({ apiKey: process.env.AUTH_RESEND_KEY, from: process.env.EMAIL_FROM })];
  if (bypassEnabled(env)) {
    list.push(Credentials({ id: "e2e", name: "E2E bypass", credentials: { email: {} }, authorize: e2eAuthorize }) as never);
  }
  return list;
}
