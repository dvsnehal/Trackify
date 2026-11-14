import { acceptInvite } from "@/app/actions/data";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ButtonLink, H1, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Invitation" };

// Signed-out visitors are sent to sign in first (proxy.ts) and come back here afterwards.
export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await getContext();
  return (
    <Page width="max-w-[680px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-6"><H1>You&rsquo;ve been invited to help</H1></div><p className="mt-3 text-white/85">Someone has asked you to help look after their family&rsquo;s lab reports.</p></>}>
      <p className="text-lg">If you accept, you&rsquo;ll be able to see their reports and results, add, check and delete reports, edit people&rsquo;s details, and add notes. You are signed in as <strong>{ctx.user.email}</strong>.</p>
      <ActionForm action={acceptInvite} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <SubmitButton pendingText="Accepting…" className="w-full sm:w-auto">Accept invitation</SubmitButton>
      </ActionForm>
      <ButtonLink href="/" variant="quiet" className="mt-3">Not now</ButtonLink>
    </Page>
  );
}
