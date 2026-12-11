import { ProfileTabs, ResultsViews } from "@/components/app-hero";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEvent, saveEvent } from "@/app/actions/events";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Button, ButtonLink, EmptyState, Field, H1, H2, inputClass, Page, SelectField } from "@/components/ui";
import { formatDate, todayIST } from "@/lib/format";
import { medicineList } from "@/lib/domain/medicines";
import { getContext } from "@/lib/supabase/context";
import { EVENT_TYPES } from "@/lib/strings";

export const metadata = { title: "Timeline" };

type Ev = { id: string; event_date: string; type: string; label: string; notes: string | null; medicine: string | null; dose: string | null };

function EventFields({ profileId, e }: { profileId: string; e?: Ev }) {
  const k = e?.id ?? "new";
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <input type="hidden" name="profile_id" value={profileId} />
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field label="Date" name={`event_date`} id={`date-${k}`} type="date" max={todayIST()} defaultValue={e?.event_date ?? todayIST()} required />
      <SelectField label="What happened" name="type" id={`type-${k}`} defaultValue={e?.type ?? "dose_changed"}>
        {Object.entries(EVENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </SelectField>
      <Field label="Medicine or supplement (if any)" name="medicine" id={`medicine-${k}`} maxLength={80} defaultValue={e?.medicine ?? ""} autoComplete="off" hint="As written on the prescription or pack" />
      <Field label="Dose (optional)" name="dose" id={`dose-${k}`} maxLength={40} defaultValue={e?.dose ?? ""} autoComplete="off" hint="As the doctor wrote it, for example 50 mcg" />
      <Field label="Short note (shown on charts)" name="label" id={`label-${k}`} maxLength={80} defaultValue={e?.label} hint="Optional for a medicine: its name and dose are used" className="md:col-span-2" />
      <div className="md:col-span-2">
        <label htmlFor={`notes-${k}`} className="mb-1 block text-sm font-semibold text-muted">More detail (optional)</label>
        <textarea id={`notes-${k}`} name="notes" rows={2} maxLength={500} defaultValue={e?.notes ?? ""} className={`${inputClass} py-3`} />
      </div>
    </div>
  );
}

export default async function Timeline({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  const [{ data: events }, { data: reports }] = await Promise.all([
    ctx.supabase.from("treatment_events").select("id, event_date, type, label, notes, medicine, dose").eq("profile_id", profile.id),
    ctx.supabase.from("reports").select("id, report_date, lab_name").eq("profile_id", profile.id).eq("status", "confirmed"),
  ]);
  const items = [
    ...(events ?? []).map((e) => ({ kind: "event" as const, date: e.event_date, e })),
    ...(reports ?? []).map((r) => ({ kind: "report" as const, date: r.report_date!, r })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const medicines = medicineList(events ?? []);

  return (
    <Page hero={<>
      <ButtonLink href={`/p/${profile.id}`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}&rsquo;s results</ButtonLink>
      <div className="mt-4"><H1>Timeline</H1></div>
      <p className="mt-3 max-w-[56ch] text-white/85">Reports and your own notes, newest first. Notes show as markers on every chart.</p>
    </>}>
      <div className="space-y-9">
        <ProfileTabs profileId={profile.id} current="results" />
        <ResultsViews profileId={profile.id} current="timeline" />
        {medicines.length > 0 && (
          <section aria-labelledby="meds">
            <H2 id="meds">Medicines and supplements</H2>
            <p className="mt-1 text-muted">From the notes below, exactly as entered.</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {medicines.map((m) => (
                <li key={m.name} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2">
                  <span><strong>{m.name}</strong>{m.dose && <span> · {m.dose}</span>}</span>
                  <span className="text-sm text-muted">{m.stopped ? `Stopped ${formatDate(m.stopped)}` : m.since ? `Taking since ${formatDate(m.since)}` : "Taking"}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="add">
          <H2 id="add">Add a note</H2>
          <ActionForm action={saveEvent} className="mt-4 rounded-block bg-surface p-5">
            <EventFields profileId={profile.id} />
            <SubmitButton icon="plus" pendingText="Adding…" className="mt-5 w-full md:w-auto">Add to timeline</SubmitButton>
          </ActionForm>
        </section>

        <section aria-labelledby="list">
          <H2 id="list" count={items.length}>Everything so far</H2>
          {items.length === 0 ? (
            <div className="mt-4"><EmptyState title="Nothing here yet">Saved reports and the notes you add will be listed here in date order.</EmptyState></div>
          ) : (
            <ol className="mt-4 space-y-3">
              {items.map((it) => it.kind === "report" ? (
                <li key={`r-${it.r.id}`}>
                  <Link href={`/reports/${it.r.id}`} className="flex min-h-16 items-center gap-4 rounded-block border-2 border-surface p-5 hover:bg-surface">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-petrol text-white"><Icon name="file" /></span>
                    <span className="min-w-0 flex-1"><span className="block font-bold">Lab report</span><span className="text-sm text-muted">{formatDate(it.date)} · {it.r.lab_name ?? "Lab not named"}</span></span>
                    <Icon name="chevronRight" className="shrink-0 text-muted" />
                  </Link>
                </li>
              ) : (
                <li key={`e-${it.e.id}`} className="rounded-block bg-surface p-5">
                  <div className="flex items-start gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sun"><Icon name="flag" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{it.e.label}</p>
                      <p className="text-sm text-muted">{formatDate(it.date)} · {EVENT_TYPES[it.e.type as keyof typeof EVENT_TYPES]}</p>
                      {it.e.notes && <p className="mt-2 whitespace-pre-line">{it.e.notes}</p>}
                    </div>
                  </div>
                  <details className="mt-3">
                    <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold text-petrol"><Icon name="edit" size={18} />Change or delete</summary>
                    <ActionForm action={saveEvent} className="mt-3">
                      <EventFields profileId={profile.id} e={it.e} />
                      <SubmitButton variant="secondary" pendingText="Saving…" className="mt-4">Save changes</SubmitButton>
                    </ActionForm>
                    <form action={deleteEvent} className="mt-3">
                      <input type="hidden" name="id" value={it.e.id} /><input type="hidden" name="profile_id" value={profile.id} />
                      <Button type="submit" variant="danger" icon="trash">Delete this note</Button>
                    </form>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Page>
  );
}
