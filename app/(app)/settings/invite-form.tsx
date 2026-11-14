"use client";

import { useActionState, useTransition } from "react";
import { createInvite, type InviteState } from "@/app/actions/data";
import { buttonClass, Field, Notice } from "@/components/ui";

export function InviteForm() {
  const [state, action, pending] = useActionState<InviteState, FormData>(createInvite, null);
  const [, start] = useTransition();
  return (
    <form className="mt-4 max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); start(() => action(d)); }}>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.link && (
        <Notice tone="attention">
          <p className="font-bold">{state.ok} Send them this link. It is shown only once and works for 7 days.</p>
          <p className="mt-2 break-all rounded-field bg-white p-3 font-mono text-sm" data-testid="invite-link">{state.link}</p>
          <button type="button" className={buttonClass("secondary", "mt-3")} onClick={() => navigator.clipboard?.writeText(state.link!)}>Copy link</button>
        </Notice>
      )}
      <Field label="Their email address" name="email" id="invite-email" type="email" autoComplete="off" required hint="They must sign in with this exact address to accept." />
      <button type="submit" disabled={pending} className={buttonClass("secondary")}>{pending ? "Creating…" : "Create invitation link"}</button>
    </form>
  );
}
