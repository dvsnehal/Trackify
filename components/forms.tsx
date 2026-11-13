"use client";

import { createContext, use, useActionState, useTransition, type ReactNode } from "react";
import { buttonClass, Notice } from "./ui";
import { Icon, type IconName } from "./icon";

const PendingContext = createContext(false);

export type FormState = { error?: string; ok?: string } | null;
export type FormAction = (prev: FormState, data: FormData) => Promise<FormState>;

// A form bound to a server action. Errors appear above the fields and are announced.
export function ActionForm({ action, children, className = "" }: { action: FormAction; children: ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, null);
  const [pending, startTransition] = useTransition();
  return (
    // Submitted by hand (not <form action>) so React does not clear what the person typed when
    // the server sends back an error.
    <form
      className={className}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      <PendingContext value={pending}>
      {state?.error && <div className="mb-4"><Notice tone="error">{state.error}</Notice></div>}
      {state?.ok && <div className="mb-4"><Notice>{state.ok}</Notice></div>}
      {children}
      </PendingContext>
    </form>
  );
}

export function SubmitButton({ children, pendingText = "Working…", variant = "primary", icon, className = "", name, value }:
  { children: ReactNode; pendingText?: string; variant?: "primary" | "secondary" | "danger" | "onDark" | "quiet"; icon?: IconName; className?: string; name?: string; value?: string }) {
  const pending = use(PendingContext);
  return (
    <button type="submit" name={name} value={value} aria-disabled={pending} onClick={pending ? (e) => e.preventDefault() : undefined} className={buttonClass(variant, className)}>
      {icon && <Icon name={icon} />}
      {pending ? pendingText : children}
    </button>
  );
}
