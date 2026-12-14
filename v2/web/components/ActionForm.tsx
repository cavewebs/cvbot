"use client";
import { useActionState, type FormHTMLAttributes, type ReactNode } from "react";
import type { FormState } from "../lib/errors.ts";

/** A form bound to a server action that shows the action's error or message (plain text) above its fields. */
export function ActionForm({
  action,
  children,
  submit,
  ...rest
}: { action: (prev: FormState, fd: FormData) => Promise<FormState>; children: ReactNode; submit: string } & Omit<FormHTMLAttributes<HTMLFormElement>, "action">) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} {...rest}>
      {state?.error && <p role="alert" className="error">{state.error}</p>}
      {state?.message && <p role="status" className="notice">{state.message}</p>}
      {children}
      <button type="submit" disabled={pending}>{pending ? "Working…" : submit}</button>
    </form>
  );
}
