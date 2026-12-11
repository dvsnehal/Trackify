"use client";

import { useActionState, useTransition } from "react";
import { createDoctorLink, type DoctorLinkState } from "@/app/actions/doctor-links";
import { buttonClass, Notice } from "@/components/ui";
import { Icon } from "@/components/icon";

// A read-only copy of this sheet for the doctor's own phone or computer. 24 hours.
export function DoctorLinkForm({ profileId, from, to, tests }: { profileId: string; from: string; to: string; tests: string[] }) {
  const [state, action, pending] = useActionState<DoctorLinkState, FormData>(createDoctorLink, null);
  const [, start] = useTransition();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); start(() => action(d)); }}>
      <input type="hidden" name="profile_id" value={profileId} />
      <input type="hidden" name="from" value={from} /><input type="hidden" name="to" value={to} />
      {tests.map((t) => <input key={t} type="hidden" name="t" value={t} />)}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.link && (
        <Notice tone="attention">
          <p className="font-bold">Send this to the doctor. It shows this sheet as it is now, read-only, and stops working in 24 hours.</p>
          <p className="mt-2 break-all rounded-field bg-white p-3 font-mono text-sm" data-testid="doctor-link">{state.link}</p>
          <button type="button" className={buttonClass("secondary", "mt-3")} onClick={() => navigator.clipboard?.writeText(state.link!)}>Copy link</button>
        </Notice>
      )}
      {!state?.link && <button type="submit" disabled={pending} className={buttonClass("secondary")}><Icon name="share" />{pending ? "Creating…" : "Create a link for the doctor"}</button>}
    </form>
  );
}
