import { redirect } from "next/navigation";
import { auth } from "../auth.ts";
import { isAllowed } from "./auth-rules.ts";

/** The signed-in user's id, or null. Every read and write is scoped by this (R27). */
export async function sessionUserId(): Promise<string | null> {
  const user = (await auth())?.user;
  // Sessions are JWTs that outlive an ALLOWED_EMAILS change: re-check on every request.
  return user?.id && isAllowed(user.email ?? "") ? user.id : null;
}

/** For pages and actions: the user's id, or a redirect to sign-in. */
export async function requireUserId(): Promise<string> {
  const id = await sessionUserId();
  if (!id) redirect("/signin");
  return id;
}
