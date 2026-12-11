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
import { formatDate } from "@/lib/format";
import { bigChange, previousResult } from "@/lib/domain/trends";
import { CRITICAL_LIST, isCritical } from "@/lib/domain/critical";
import { normalizeAlias } from "@/lib/normalize/alias";
import { getSeries, type Point, type Series } from "@/lib/supabase/confirmed";

export const metadata = { title: "Check these values" };

type Row = Database["public"]["Tables"]["test_results"]["Row"];

function displayName(row: Row, defs: Map<string, TestDefinition>): string {
  return row.test_id ? defs.get(row.test_id)?.canonical_name ?? row.original_name : row.original_name;
}

type Last = { text: string; date: string; big: boolean };

// The previous confirmed result for this row's test, matched the way getSeries keys a series.
// Shown as printed on that report. The 3x hint compares only numbers in the same unit.
function lastTime(row: Row, series: Series[], reportDate: string | null): Last | null {
  const key = row.test_id ?? `n-${normalizeAlias(row.original_name).replace(/ /g, "-")}`;
  const s = series.find((x) => x.key === key);
  const prev: Point | null = s ? previousResult(s.points, reportDate) : null;
  if (!prev) return null;
  const now = row.value_canonical === null ? null : Number(row.value_canonical);
  const big = now !== null && prev.value !== null && !prev.comparator && row.unit_canonical === prev.unit && bigChange(now, prev.value);
  return { text: `${prev.rawValue}${prev.rawUnit ? ` ${prev.rawUnit}` : ""}`, date: prev.date, big };
}

function ResultCard({ row, defs, last }: { row: Row; defs: Map<string, TestDefinition>; last: Last | null }) {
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
      {last && (
        <p className="mt-2 text-sm text-muted">
          Last time: <strong className="text-ink">{last.text}</strong> on {formatDate(last.date)}
          {last.big && <span className="mt-1 flex items-start gap-1.5 font-semibold text-ink"><Icon name="alert" size={16} className="mt-0.5 shrink-0 text-above" />Big change, check this against the PDF</span>}
        </p>
      )}
      <div className="mt-3">
        <label htmlFor={`range:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Range printed on the report<span className="sr-only"> for {name}</span></label>
        <input id={`range:${row.id}`} name={`range:${row.id}`} defaultValue={row.ref_text ?? ""} maxLength={300} autoComplete="off" placeholder="None printed" className={`${inputClass} text-base`} />
      </div>
      {canRemap && (
        <div className="mt-3">
          <label htmlFor={`test:${row.id}`} className="mb-1 block text-sm font-semibold text-muted">Which test is this?</label>
          <input id={`test:${row.id}`} name={`test:${row.id}`} list="test-names" defaultValue={row.test_id ? defs.get(row.test_id)?.canonical_name ?? "" : ""}
            placeholder="Start typing, or leave empty to keep the printed name" autoComplete="off" aria-describedby={`test-hint:${row.id}`} className={`${inputClass} text-base`} />
          <p id={`test-hint:${row.id}`} className="mt-1 text-sm text-muted">Type a few letters and pick from the list. Short names such as &ldquo;Hb&rdquo; work too.</p>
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

  const [{ data: results }, { data: text }, dict, signed, series] = await Promise.all([
    supabase.from("test_results").select("*").eq("report_id", id).order("sort_order"),
    supabase.from("report_texts").select("raw_text").eq("report_id", id).maybeSingle(),
    loadDictionary(supabase),
    supabase.storage.from("reports").createSignedUrl(report.file_path, 300), // 5 minutes (§6)
    getSeries(supabase, report.profile_id), // confirmed values only (§5.8)
  ]);
  const last = (r: Row) => lastTime(r, series, report.report_date);
  const rows = results ?? [];
  const defs = new Map(dict.definitions.map((d) => [d.id, d]));
  const attention = rows.filter((r) => !r.edited_by_user && r.attention.length > 0);
  const rest = rows.filter((r) => !attention.includes(r));
  const sections = [...new Set(rest.map((r) => r.section ?? "Results"))];
  const otherPerson = text ? looksLikeSomeoneElse(parsePatientHeader(text.raw_text), profile.display_name) : false;
  const empty = rows.length === 0;
  const critical = rows.filter((r) => isCritical(r.test_id ? defs.get(r.test_id)?.slug : null, r.value_canonical === null ? null : Number(r.value_canonical), r.unit_canonical));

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
      </>} width="max-w-[1400px]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-9">
          {critical.length > 0 && (
            // Red is used ONLY here and for errors (panel M5): routine out-of-range values are never red.
            <section aria-labelledby="critical" className="rounded-block border-4 border-danger bg-[#fdf0f0] p-5">
              <h2 id="critical" className="flex items-center gap-2 font-display text-xl font-bold text-danger"><Icon name="alert" />Please look at this before saving</h2>
              <ul className="mt-2 space-y-1">
                {critical.map((r) => <li key={r.id}><strong>{displayName(r, defs)}</strong>: {r.value_raw}{r.unit_raw ? ` ${r.unit_raw}` : ""}{report.report_date ? `, sample date ${formatDate(report.report_date)}` : ""}</li>)}
              </ul>
              <p className="mt-2">{critical.length === 1 ? "This value is" : "These values are"} past a limit on the clinician-reviewed critical-value list (version {CRITICAL_LIST.version}). Check it against the PDF.</p>
              <label className="mt-3 flex min-h-12 items-center gap-3 font-bold"><input type="checkbox" name="critical_ack" required className="size-6 shrink-0" />I have seen this</label>
            </section>
          )}
          {report.status === "unsupported" && <Notice tone="attention">{ERRORS.scanned}</Notice>}
          {report.status === "needs_review" && empty && <Notice tone="attention"><strong>We didn&rsquo;t find any test results in this PDF.</strong> It may be a bill, receipt or letter rather than a lab report. If so, delete it below. If it is a report, you can type the values in.</Notice>}
          {report.status === "failed" && <Notice tone="attention"><strong>We couldn&rsquo;t read this report automatically.</strong> You can type the values in below. Open the PDF with the button above to copy from it.</Notice>}
          {otherPerson && <Notice tone="attention"><strong>This report may be for someone else.</strong> The name printed on it doesn&rsquo;t look like {profile.display_name}. If it belongs to another person, delete it here and add it under their name.</Notice>}

          {attention.length > 0 && (
            <section aria-labelledby="attn">
              <H2 id="attn" count={attention.length}>Please check these first</H2>
              <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">{attention.map((r) => <ResultCard key={r.id} row={r} defs={defs} last={last(r)} />)}</ul>
            </section>
          )}
          {sections.map((s) => (
            <section key={s} aria-labelledby={`sec-${s}`}>
              <H2 id={`sec-${s}`}>{s.length > 3 && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s}</H2>
              <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">{rest.filter((r) => (r.section ?? "Results") === s).map((r) => <ResultCard key={r.id} row={r} defs={defs} last={last(r)} />)}</ul>
            </section>
          ))}

          <datalist id="test-names">{dict.definitions.map((d) => <option key={d.id} value={d.canonical_name} />)}</datalist>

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

          <SubmitButton variant="quiet" pendingText="Deleting…" name="intent" value="discard" icon="trash">Delete this report instead</SubmitButton>

          <div className="sticky bottom-0 -mx-4 border-t border-line bg-white px-4 py-3 md:-mx-8 md:px-8">
            <SubmitButton pendingText="Saving…" icon="check" className="w-full md:w-auto" name="intent" value="confirm">These values are correct — Save</SubmitButton>
          </div>
        </div>
        {signed.data && (
          <aside aria-label="Original PDF" className="hidden lg:block">
            <iframe title="Original PDF of this report" src={signed.data.signedUrl} className="sticky top-4 h-[calc(100dvh-2rem)] w-full rounded-block border-2 border-track bg-surface" />
          </aside>
        )}
        </div>
      </Page>
    </ActionForm>
  );
}
