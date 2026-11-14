import { ActionForm, SubmitButton, type FormAction } from "./forms";
import { Icon } from "./icon";
import { Field } from "./ui";

// Permanent deletes sit behind a typed confirmation (§6).
export function DeleteForm({ action, id, summary, warning, word, button }:
  { action: FormAction; id?: string; summary: string; warning: string; word: string; button: string }) {
  const key = id ?? "account";
  return (
    <details className="rounded-block border-2 border-danger/40 p-5">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold text-danger"><Icon name="trash" />{summary}</summary>
      <ActionForm action={action} className="mt-3">
        {id && <input type="hidden" name="id" value={id} />}
        <p className="max-w-[60ch]">{warning}</p>
        <Field className="mt-4 max-w-sm" label={`Type ${word} to confirm`} name="confirm" id={`confirm-${key}`} autoComplete="off" autoCapitalize="off" required />
        <SubmitButton variant="danger" icon="trash" pendingText="Deleting…" className="mt-4">{button}</SubmitButton>
      </ActionForm>
    </details>
  );
}
