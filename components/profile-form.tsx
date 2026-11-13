import { ActionForm, SubmitButton, type FormAction } from "./forms";
import { Field, SelectField } from "./ui";
import { RELATIONS } from "@/lib/strings";
import { todayIST } from "@/lib/format";

type Values = { id?: string; display_name?: string; relation_to_owner?: string; date_of_birth?: string | null; sex?: string | null };

export function ProfileForm({ action, values = {}, submit }: { action: FormAction; values?: Values; submit: string }) {
  return (
    <ActionForm action={action} className="grid max-w-xl gap-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <Field label="Name" name="display_name" defaultValue={values.display_name} required maxLength={80} autoComplete="off" />
      <SelectField label="Who is this?" name="relation_to_owner" defaultValue={values.relation_to_owner ?? "Self"}>
        {RELATIONS.map((r) => <option key={r} value={r}>{r === "Self" ? "Me" : `My ${r.toLowerCase()}`.replace("My other", "Someone else")}</option>)}
      </SelectField>
      <Field label="Date of birth (optional)" name="date_of_birth" type="date" max={todayIST()} defaultValue={values.date_of_birth ?? ""} hint="Used to show age on the doctor sheet." />
      <SelectField label="Sex (optional)" name="sex" defaultValue={values.sex ?? ""}>
        <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
      </SelectField>
      <label className="flex items-start gap-3 rounded-block bg-surface p-4">
        <input type="checkbox" name="guardian" className="mt-1 size-6 shrink-0" />
        <span><span className="font-semibold">Only if this person is under 18:</span> I am their parent or legal guardian, and I agree to their reports being stored here.</span>
      </label>
      <SubmitButton pendingText="Saving…" className="w-full sm:w-auto sm:justify-self-start">{submit}</SubmitButton>
    </ActionForm>
  );
}
