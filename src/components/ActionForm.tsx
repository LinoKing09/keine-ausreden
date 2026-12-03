"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { Notice } from "./ui";

export type FormState = { error?: string; success?: string; reset?: number } | null;

export function ActionForm({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && (state?.success || state?.reset)) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      {state?.success && <Notice kind="success">{state.success}</Notice>}
      {children}
    </form>
  );
}
