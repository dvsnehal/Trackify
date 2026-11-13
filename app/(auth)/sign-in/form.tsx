"use client";

import { useActionState, useTransition } from "react";
import { requestCode, verifyCode, type SignInState } from "@/app/actions/auth";
import { buttonClass } from "@/components/ui";
import { Field, Notice } from "@/components/ui";

function Submit({ pending, children, pendingText, quiet = false }: { pending: boolean; children: string; pendingText: string; quiet?: boolean }) {
  return <button type="submit" disabled={pending} className={buttonClass(quiet ? "quiet" : "primary", quiet ? "" : "w-full")}>{pending ? pendingText : children}</button>;
}

export function SignInForm({ next }: { next: string }) {
  const [sent, requestAction, requesting] = useActionState<SignInState, FormData>(requestCode, null);
  const [verified, verifyAction, verifying] = useActionState<SignInState, FormData>(verifyCode, null);
  const [, start] = useTransition();
  // submit by hand so React keeps what was typed when the server answers with an error
  const submit = (action: (d: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(() => action(data));
  };
  const email = verified?.email ?? sent?.email;

  if (sent?.step === "code" && email) {
    return (
      <div className="space-y-5">
        <Notice>If <strong>{email}</strong> has been invited, a 6-digit code is on its way. It can take a minute.</Notice>
        {verified?.error && <Notice tone="error">{verified.error}</Notice>}
        <form onSubmit={submit(verifyAction)} className="space-y-5">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus />
          <Submit pending={verifying} pendingText="Checking…">Sign in</Submit>
        </form>
        <form onSubmit={submit(requestAction)}>
          <input type="hidden" name="email" value={email} />
          <Submit pending={requesting} pendingText="Sending…" quiet>Send a new code</Submit>
        </form>
      </div>
    );
  }
  return (
    <form onSubmit={submit(requestAction)} className="space-y-5">
      {sent?.error && <Notice tone="error">{sent.error}</Notice>}
      <Field label="Your email address" name="email" type="email" autoComplete="email" required hint="We'll email you a 6-digit code. There is no password to remember." />
      <Submit pending={requesting} pendingText="Sending…">Email me a code</Submit>
    </form>
  );
}
