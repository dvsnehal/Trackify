"use client";

import { useActionState, useTransition } from "react";
import { requestPatientConsent, type ConsentLinkState } from "@/app/actions/consent";
import { buttonClass, Notice } from "@/components/ui";
import { PATIENT_CONSENT_DAYS } from "@/lib/strings";

export function ConsentLinkForm({ profileId, name }: { profileId: string; name: string }) {
  const [state, action, pending] = useActionState<ConsentLinkState, FormData>(requestPatientConsent, null);
  const [, start] = useTransition();
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); start(() => action(d)); }}>
      <input type="hidden" name="profile_id" value={profileId} />
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.link && (
        <Notice tone="attention">
          <p className="font-bold">Send {name} this link, for example on WhatsApp. It is shown only once, works once, and expires in {PATIENT_CONSENT_DAYS} days.</p>
          <p className="mt-2 break-all rounded-field bg-white p-3 font-mono text-sm" data-testid="consent-link">{state.link}</p>
          <button type="button" className={buttonClass("secondary", "mt-3")} onClick={() => navigator.clipboard?.writeText(state.link!)}>Copy link</button>
        </Notice>
      )}
      <button type="submit" disabled={pending} className={buttonClass("secondary", state?.link ? "mt-3" : "")}>{pending ? "Creating…" : `Create a link for ${name}`}</button>
    </form>
  );
}
