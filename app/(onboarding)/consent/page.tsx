import { redirect } from "next/navigation";
import { acceptConsent } from "@/app/actions/account";
import { signOut } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { H1, Notice, Page } from "@/components/ui";
import { getContext } from "@/lib/supabase/context";
import { CONSENT_POINTS } from "@/lib/strings";

export const metadata = { title: "How your data is used" };

export default async function Consent({ searchParams }: { searchParams: Promise<{ withdrawn?: string }> }) {
  const ctx = await getContext();
  const { withdrawn } = await searchParams;
  if (ctx.hasConsent) redirect("/");
  return (
    <Page width="max-w-[680px]" hero={<><p className="font-display text-lg font-bold">Report Tracker</p><div className="mt-6"><H1>Before you add a report</H1></div><p className="mt-3 text-white/85">Lab reports are private. Here is exactly what happens to yours.</p></>}>
      {withdrawn && (
        <div className="mb-6"><Notice tone="attention"><strong>Your consent is withdrawn.</strong> We have stopped reading new reports. Your saved data is untouched: you can download or delete it in <a className="font-bold underline" href="/settings">Settings</a>, or agree again below to keep using the app.</Notice></div>
      )}
      <ol className="space-y-5">
        {CONSENT_POINTS.map((p, i) => (
          <li key={p.title} className="flex gap-4">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-petrol font-display font-bold text-white">{i + 1}</span>
            <div><h2 className="font-display text-lg font-bold">{p.title}</h2><p className="mt-1 text-muted">{p.body}</p></div>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">The full <a className="font-bold underline" href="/privacy">privacy notice</a> has more detail.</p>
      <ActionForm action={acceptConsent} className="mt-8">
        <label className="flex min-h-12 items-start gap-3 rounded-block bg-surface p-4 text-lg font-semibold">
          <input type="checkbox" name="agree" className="mt-1 size-6 shrink-0" required />
          I understand and agree to my reports being stored and read in this way.
        </label>
        <SubmitButton className="mt-5 w-full" pendingText="Saving…">Agree and continue</SubmitButton>
      </ActionForm>
      <form action={signOut} className="mt-3"><button className="min-h-12 w-full rounded-full text-petrol underline decoration-2 underline-offset-4">I don&rsquo;t agree. Sign me out.</button></form>
    </Page>
  );
}
