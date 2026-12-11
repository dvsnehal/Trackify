import { strToU8, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { NextResponse } from "next/server";
import { audit } from "@/lib/security/audit";
import { underRateLimit } from "@/lib/security/rateLimit";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";
import { todayIST } from "@/lib/format";
import { DISCLAIMER } from "@/lib/strings";

export const maxDuration = 120;

// A cell starting with = + - @ (unless it is a plain number) would be run as a formula by a spreadsheet.
function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

// "Export my data" (§6): everything in the organisation the user OWNS, as a ZIP of JSON + CSV plus
// the original PDFs. Streamed, so it is not bound by the platform's response-size limit.
export async function GET() {
  const ctx = await getContext();
  if (!ctx.ownOrgId) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await underRateLimit("export", ctx.user.id))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const { supabase } = ctx;
  const orgId = ctx.ownOrgId;
  const profiles = ctx.profiles.filter((p) => p.org_id === orgId);
  const ids = profiles.map((p) => p.id);
  const [{ data: reports }, { data: events }, { data: summaries }, { data: consents }] = await Promise.all([
    supabase.from("reports").select("id, profile_id, lab_name, report_date, collected_at, status, source, page_count, file_path, created_at, confirmed_at").eq("org_id", orgId).order("report_date"),
    supabase.from("treatment_events").select("id, profile_id, event_date, type, label, notes, medicine, dose").in("profile_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]).order("event_date"),
    supabase.from("report_summaries").select("report_id, text, generator"),
    supabase.from("consents").select("consent_version, accepted_at, withdrawn_at").eq("user_id", ctx.user.id),
  ]);
  const series = (await Promise.all(profiles.map(async (p) => ({ profile: p, series: await getSeries(supabase, p.id) }))));
  const results = series.flatMap(({ profile, series }) => series.flatMap((s) => s.points.map((pt) => ({
    profile: profile.display_name, profile_id: profile.id, report_id: pt.reportId, date: pt.date, lab: pt.lab, test: s.name, category: s.category,
    value_as_printed: pt.rawValue, unit_as_printed: pt.rawUnit, value: pt.comparable ? pt.value : null, unit: pt.comparable ? s.unit : null,
    comparator: pt.comparator, text_result: pt.text, range_low: pt.refLow, range_high: pt.refHigh, range_as_printed: pt.refText, position_vs_report_range: pt.position,
  }))));
  await audit(supabase, { org_id: orgId, action: "data_exported", entity_type: "organization", entity_id: orgId });

  const nameOf = new Map(profiles.map((p) => [p.id, p.display_name]));
  const safe = (s: string) => s.replace(/[^\w.-]+/g, "_").slice(0, 60);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const zip = new Zip((err, chunk, final) => {
        if (err) return controller.error(err);
        controller.enqueue(chunk);
        if (final) controller.close();
      });
      const add = (name: string, text: string) => { const f = new ZipDeflate(name); zip.add(f); f.push(strToU8(text), true); };
      add("README.txt", `Report Tracker export, ${todayIST()}\n\nresults.csv holds CONFIRMED values only: the ones you checked and saved. Reports still waiting for your check are listed in reports.csv with their status, and their PDFs are in pdfs/, but their unconfirmed values are not exported.\n\n"value" and "unit" are in a common unit so results can be compared; "value_as_printed" and "unit_as_printed" are exactly what the report said. Ranges are the ones printed on each report.\n\n${DISCLAIMER}\n`);
      add("profiles.csv", csv(["id", "name", "relation", "date_of_birth", "sex"], profiles.map((p) => [p.id, p.display_name, p.relation_to_owner, p.date_of_birth, p.sex])));
      add("reports.csv", csv(["id", "person", "report_date", "collected_on", "lab", "status", "added_via", "pages", "added_at", "confirmed_at"], (reports ?? []).map((r) => [r.id, nameOf.get(r.profile_id), r.report_date, r.collected_at, r.lab_name, r.status, r.source, r.page_count, r.created_at, r.confirmed_at])));
      add("results.csv", csv(Object.keys(results[0] ?? { profile: "" }), results.map((r) => Object.values(r))));
      add("events.csv", csv(["id", "person", "date", "type", "note", "detail", "medicine", "dose"], (events ?? []).map((e) => [e.id, nameOf.get(e.profile_id), e.event_date, e.type, e.label, e.notes, e.medicine, e.dose])));
      add("data.json", JSON.stringify({ exported_on: todayIST(), profiles, reports: (reports ?? []).map(({ file_path: _f, ...r }) => r), confirmed_results: results, events: events ?? [], summaries: (summaries ?? []).filter((s) => (reports ?? []).some((r) => r.id === s.report_id)), consents: consents ?? [] }, null, 2));
      for (const r of reports ?? []) {
        const file = await supabase.storage.from("reports").download(r.file_path);
        if (file.error) continue;
        const f = new ZipPassThrough(`pdfs/${safe(nameOf.get(r.profile_id) ?? "person")}/${r.report_date ?? "undated"}_${r.id.slice(0, 8)}.pdf`);
        zip.add(f);
        f.push(new Uint8Array(await file.data.arrayBuffer()), true);
      }
      zip.end();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="report-tracker-export-${todayIST()}.zip"`, "Cache-Control": "private, no-store" } });
}
