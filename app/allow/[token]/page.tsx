import { givePatientConsent } from "@/app/actions/consent";
import { ActionForm, SubmitButton } from "@/components/forms";
import { H1, Notice, Page } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { APP_NAME, PATIENT_CONSENT_POINTS } from "@/lib/strings";

export const metadata = { title: "Allow family caregivers" };

// Panel M6: opened by the person whose reports these are. No account needed; the link is the proof.
export default async function Allow({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f]{48}$/.test(token) ? await supabase.rpc("patient_consent_request", { p_token: token }) : { data: null };
  const req = data?.[0];
  return (
    <Page width="max-w-[680px]" hero={<><p className="font-display text-lg font-bold">{APP_NAME}</p><div className="mt-6"><H1>{req ? `${req.person}, may your family caregivers see your reports?` : "This link doesn't work"}</H1></div></>}>
      {req ? (
        <>
          <p className="text-lg">This was sent by <strong>{req.family}</strong>.</p>
          <ul className="mt-4 max-w-[64ch] list-disc space-y-2 pl-5">{PATIENT_CONSENT_POINTS.map((p) => <li key={p}>{p}</li>)}</ul>
          <ActionForm action={givePatientConsent} className="mt-6">
            <input type="hidden" name="token" value={token} />
            <SubmitButton pendingText="Saving…" className="w-full sm:w-auto">I allow this</SubmitButton>
          </ActionForm>
          <p className="mt-3 text-muted">If you don&rsquo;t want this, just close this page. Nothing changes.</p>
        </>
      ) : (
        <Notice>It may have been used already, or it has expired. Please ask the person who sent it for a new one.</Notice>
      )}
    </Page>
  );
}
