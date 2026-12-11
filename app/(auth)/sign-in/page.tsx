import { TAGLINE } from "@/lib/strings";
import { redirect } from "next/navigation";
import { H1, Notice, Page } from "@/components/ui";
import { getUser, safeNext } from "@/lib/supabase/context";
import { SignInForm } from "./form";

export const metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const params = await searchParams;
  if (await getUser()) redirect(safeNext(params.next));
  return (
    <Page width="max-w-[560px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-8"><H1>{TAGLINE}</H1></div><p className="mt-3 text-white/85">Add the PDFs your lab sends you and see how each result changes over time.</p></>}>
      <div className="space-y-5">
        {params.expired && <Notice tone="attention">That sign-in link has expired or was already used. Ask for a new code below.</Notice>}
        <SignInForm next={safeNext(params.next)} />
        <p className="text-sm text-muted">Sign-in is by invitation for now. If your address hasn&rsquo;t been invited, no email will arrive.</p>
      </div>
    </Page>
  );
}
