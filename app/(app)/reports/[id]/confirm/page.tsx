import { notFound, redirect } from "next/navigation";
import { saveConfirmScreen } from "@/app/actions/reports";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icon";
import { ButtonLink, Field, H1, H2, inputClass, Notice, Page } from "@/components/ui";
import { loadDictionary, type TestDefinition } from "@/lib/reports/dictionary";
import { looksLikeSomeoneElse, parsePatientHeader } from "@/lib/security/redaction";
import { getContext } from "@/lib/supabase/context";
import type { Database } from "@/lib/supabase/database.types";
import { todayIST } from "@/lib/format";
import { ATTENTION_REASONS, ERRORS } from "@/lib/strings";

export const metadata = { title: "Check these values" };

type Row = Database["public"]["Tables"]["test_results"]["Row"];

function displayName(row: Row, defs: Map<string, TestDefinition>): string {
  return row.test_id ? defs.get(row.test_id)?.canonical_name ?? row.original_name : row.original_name;
}

function ResultCard({ row, defs, all }: { row: Row; defs: Map<string, TestDefinition>; all: TestDefinition[] }) {
  const needsLook = !row.edited_by_user && row.attention.length > 0;
  const reasons = needsLook ? (row.attention as (keyof typeof ATTENTION_REASONS)[]) : [];
  const name = displayName(row, defs);
  const canRemap = needsLook && row.attention.some((a) => a === "unmapped" || a === "low_confidence");
  return (
    <li className={`rounded-block p-5 ${needsLook ? "bg-sun-soft ring-2 ring-above" : "bg-surface"}`}>
      {reasons.map((r) => (
        <p key={r} className="mb-3 flex items-start gap-2 font-bold text-above"><Icon name="alert" className="mt-0.5 shrink-0" />{ATTENTION_REASONS[r]}</p>
      ))}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-bold">{name}</p>
          {name !== row.original_name && <p className="text-sm text-muted">Printed as: {row.original_name}</p>}
        </div>
        <button type="submit" name="intent" value={`delete:${row.id}`} aria-label={`Delete ${name}`}
          className="grid size-12 shrink-0 place-items-center rounded-full text-muted hover:bg-white hover:text-danger"><Icon name="trash" /></button>
      </div>
      <div className="mt-3 grid grid-cols-[1.2fr_1fr] gap-3">
        <div>
          <label htmlFor={`value:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Value<span className="sr-only"> for {name}</span></label>
          <input id={`value:${row.id}`} name={`value:${row.id}`} defaultValue={row.value_raw} required maxLength={60} autoComplete="off" className={`${inputClass} font-display text-xl font-bold`} />
        </div>
        <div>
          <label htmlFor={`unit:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Unit<span className="sr-only"> for {name}</span></label>
          <input id={`unit:${row.id}`} name={`unit:${row.id}`} defaultValue={row.unit_raw ?? ""} maxLength={40} autoComplete="off" className={inputClass} />
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor={`range:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Range printed on the report<span className="sr-only"> for {name}</span></label>
        <input id={`range:${row.id}`} name={`range:${row.id}`} defaultValue={row.ref_text ?? ""} maxLength={300} autoComplete="off" placeholder="None printed" className={`${inputClass} text-base`} />
      </div>
      {canRemap && (
        <div className="mt-3">
          <label htmlFor={`test:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Which test is this?</label>
          <select id={`test:${row.id}`} name={`test:${row.id}`} defaultValue={row.test_id ?? ""} className={`${inputClass} text-base`}>
            <option value="">Keep the name printed on the report</option>
            {all.map((d) => <option key={d.id} value={d.id}>{d.canonical_name}</option>)}
          </select>
        </div>
      )}
      {needsLook && (
        <label className="mt-4 flex min-h-12 items-center gap-3 font-semibold">
          <input type="checkbox" name={`checked:${row.id}`} className="size-6 shrink-0" />
          I checked this against the report
        </label>
      )}
    </li>
  );
}

export default async function Confirm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getContext();
  const { supabase } = ctx;
  const { data: report } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!report) notFound();
  if (report.status === "confirmed") redirect(`/p/${report.profile_id}`);
  if (report.status === "uploaded" || report.status === "extracting") redirect(`/p/${report.profile_id}`);
  const profile = ctx.profiles.find((p) => p.id === report.profile_id);
  if (!profile) notFound();

  const [{ data: results }, { data: text }, dict, signed] = await Promise.all([
    supabase.from("test_results").select("*").eq("report_id", id).order("sort_order"),
    supabase.from("report_texts").select("raw_text").eq("report_id", id).maybeSingle(),
    loadDictionary(supabase),
    supabase.storage.from("reports").createSignedUrl(report.file_path, 300), // 5 minutes (§6)
  ]);
  const rows = results ?? [];
  const defs = new Map(dict.definitions.map((d) => [d.id, d]));
  const attention = rows.filter((r) => !r.edited_by_user && r.attention.length > 0);
  const rest = rows.filter((r) => !attention.includes(r));
  const sections = [...new Set(rest.map((r) => r.section ?? "Results"))];
  const otherPerson = text ? looksLikeSomeoneElse(parsePatientHeader(text.raw_text), profile.display_name) : false;
  const empty = rows.length === 0;

  return (
    <ActionForm action={saveConfirmScreen}>
      <input type="hidden" name="report_id" value={report.id} />
      <Page hero={<>
        <p className="text-white/85">Report for {profile.display_name}</p>
        <div className="mt-2"><H1>{empty ? "Type in the values" : "Do these match your report?"}</H1></div>
        <p className="mt-3 max-w-[56ch] text-white/85">
          {empty ? "Nothing is saved until you press Save." : `We read ${rows.length} ${rows.length === 1 ? "result" : "results"} from the PDF. Check each one against the report, then save. Nothing appears in your charts until you do.`}
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
          <Field label="Lab" name="lab_name" defaultValue={report.lab_name ?? ""} maxLength={200} onDark />
          <Field label="Date on the report" name="report_date" type="date" max={todayIST()} defaultValue={report.report_date ?? ""} required onDark />
          {signed.data && <ButtonLink href={signed.data.signedUrl} target="_blank" rel="noopener noreferrer" variant="onDark" icon="file" className="min-h-13">View original PDF</ButtonLink>}
        </div>
      </>}>
        <div className="space-y-9">
          {report.status === "unsupported" && <Notice tone="attention">{ERRORS.scanned}</Notice>}
          {report.status === "failed" && <Notice tone="attention"><strong>We couldn&rsquo;t read this report automatically.</strong> You can type the values in below. Open the PDF with the button above to copy from it.</Notice>}
          {otherPerson && <Notice tone="attention"><strong>This report may be for someone else.</strong> The name printed on it doesn&rsquo;t look like {profile.display_name}. If it belongs to another person, delete it here and add it under their name.</Notice>}

          {attention.length > 0 && (
            <section aria-labelledby="attn">
              <H2 id="attn" count={attention.length}>Please check these first</H2>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">{attention.map((r) => <ResultCard key={r.id} row={r} defs={defs} all={dict.definitions} />)}</ul>
            </section>
          )}
          {sections.map((s) => (
            <section key={s} aria-labelledby={`sec-${s}`}>
              <H2 id={`sec-${s}`}>{s.length > 3 && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s}</H2>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">{rest.filter((r) => (r.section ?? "Results") === s).map((r) => <ResultCard key={r.id} row={r} defs={defs} all={dict.definitions} />)}</ul>
            </section>
          ))}

          <details className="rounded-block border-2 border-track p-5" open={empty} key={rows.length}>
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold text-petrol"><Icon name="plus" />Add a test that is missing</summary>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Field label="Test name, as printed" name="new_name" maxLength={200} autoComplete="off" />
              <Field label="Value" name="new_value" maxLength={60} autoComplete="off" />
              <Field label="Unit" name="new_unit" maxLength={40} autoComplete="off" />
              <Field label="Range printed on the report" name="new_range" maxLength={300} autoComplete="off" />
            </div>
            <SubmitButton variant="secondary" pendingText="Adding…" icon="plus" className="mt-4" name="intent" value="add">Add this test</SubmitButton>
          </details>

          <div className="no-print sticky bottom-0 -mx-4 flex flex-col gap-2 bg-white/95 px-4 py-3 md:-mx-8 md:flex-row md:items-center md:px-8">
            <SubmitButton pendingText="Saving…" icon="check" className="w-full md:w-auto" name="intent" value="confirm">These values are correct — Save</SubmitButton>
            <SubmitButton variant="quiet" pendingText="Deleting…" name="intent" value="discard">Delete this report</SubmitButton>
          </div>
        </div>
      </Page>
    </ActionForm>
  );
}
