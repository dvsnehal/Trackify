import { saveRecheck } from "@/app/actions/rechecks";
import { ActionForm, SubmitButton } from "./forms";
import { Field } from "./ui";
import { todayIST } from "@/lib/format";

// Panel ruling M4: the date comes from the doctor or the person. No suggested intervals, no presets.
export function RecheckForm({ profileId }: { profileId: string }) {
  return (
    <ActionForm action={saveRecheck} className="mt-3">
      <input type="hidden" name="profile_id" value={profileId} />
      <div className="grid gap-3 md:max-w-xl md:grid-cols-2">
        <Field label="Recheck date" name="due_date" type="date" min={todayIST()} required />
        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-muted">Who set this date?</legend>
          <label className="flex min-h-11 items-center gap-2"><input type="radio" name="set_by" value="doctor" defaultChecked className="size-5" />The doctor</label>
          <label className="flex min-h-11 items-center gap-2"><input type="radio" name="set_by" value="me" className="size-5" />I chose it</label>
        </fieldset>
      </div>
      <Field label="Which tests, if they said (optional)" name="note" maxLength={120} autoComplete="off" className="mt-3 md:max-w-xl" />
      <SubmitButton variant="secondary" icon="calendar" pendingText="Saving…" className="mt-3">Save recheck date</SubmitButton>
    </ActionForm>
  );
}
