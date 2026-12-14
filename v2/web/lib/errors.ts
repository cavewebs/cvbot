import { ZodError } from "zod";

/** An error whose message is written for the user; anything else is not shown to them. */
export class UserError extends Error {}

export type FormState = { error?: string; message?: string } | null;

/** For page-level form actions: a user-facing message for expected failures; unexpected errors are rethrown. */
export function formError(e: unknown): FormState {
  if (e instanceof UserError) return { error: e.message };
  if (e instanceof ZodError) return { error: `Please check this value: ${e.issues[0]?.path.join(".") || "input"} (${e.issues[0]?.message}).` };
  throw e;
}
