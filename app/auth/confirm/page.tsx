import { confirmLink } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ButtonLink, H1, Page } from "@/components/ui";

export const metadata = { title: "Sign in" };

// Target of the link in the sign-in email. Opening the link does NOT sign anyone in: it shows this
// page, and only pressing the button does. That stops a link someone else sent you from silently
// signing your browser in to their account, and stops mail scanners from using up the link.
export default async function ConfirmLink({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash } = await searchParams;
  return (
    <Page width="max-w-[560px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-8"><H1>Finish signing in</H1></div></>}>
      {token_hash ? (
        <ActionForm action={confirmLink}>
          <input type="hidden" name="token_hash" value={token_hash} />
          <p className="text-lg">Press the button to sign in on this device. Only do this if you asked for this email yourself, just now.</p>
          <SubmitButton pendingText="Signing in…" className="mt-6 w-full">Sign me in</SubmitButton>
        </ActionForm>
      ) : (
        <><p className="text-lg">This sign-in link is incomplete.</p><ButtonLink href="/sign-in" className="mt-6">Ask for a new code</ButtonLink></>
      )}
    </Page>
  );
}
