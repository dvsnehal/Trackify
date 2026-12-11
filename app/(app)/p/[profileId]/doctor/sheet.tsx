import type { SupabaseClient } from "@supabase/supabase-js";
import { chartPoints, pointText, rangeText } from "@/components/results";
import { MiniTrend } from "@/components/mini-trend";
import { Disclaimer } from "@/components/ui";
import { medicineList, type Medicine } from "@/lib/domain/medicines";
import { selectQuestions } from "@/lib/domain/questions";
import { ageInYears, formatDate, todayIST } from "@/lib/format";
import { getSeries, type Point, type Series } from "@/lib/supabase/confirmed";
import type { Database } from "@/lib/supabase/database.types";
import { EVENT_TYPES } from "@/lib/strings";

// What the sheet shows. Plain JSON, so the same thing can be stored as a doctor-link snapshot.
export type SheetData = {
  name: string;
  age: number | null;
  from: string;
  to: string;
  prepared: string;
  series: { key: string; name: string; unit: string | null; points: Point[]; line: Point[] }[];
  events: { id: string; event_date: string; type: string; label: string }[];
  medicines?: Medicine[]; // optional: older snapshots don't have it
  questions: string[];
};

const oneYearAgo = () => { const [y, m, d] = todayIST().split("-"); return `${Number(y) - 1}-${m}-${d}`; };
const isDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

export async function buildSheet(
  supabase: SupabaseClient<Database>,
  profile: { id: string; display_name: string; date_of_birth: string | null },
  q: { from?: string; to?: string; t?: string | string[] },
) {
  const from = isDate(q.from) ?? oneYearAgo();
  const to = isDate(q.to) ?? todayIST();
  const [all, { data: events }, { data: medEvents }] = await Promise.all([
    getSeries(supabase, profile.id), // confirmed values only (§5.8)
    supabase.from("treatment_events").select("id, event_date, type, label").eq("profile_id", profile.id).gte("event_date", from).lte("event_date", to).order("event_date"),
    supabase.from("treatment_events").select("event_date, type, medicine, dose").eq("profile_id", profile.id).not("medicine", "is", null).lte("event_date", to),
  ]);
  const inRange = (s: Series) => s.points.filter((p) => p.date >= from && p.date <= to);
  const available = all.filter((s) => inRange(s).length > 0);
  const outside = (s: Series) => inRange(s).some((p) => p.position === "above" || p.position === "below");
  // Default (§8.9): tests with two or more results, or outside the report's range.
  const picked = q.t === undefined ? available.filter((s) => inRange(s).length >= 2 || outside(s)).map((s) => s.key) : [q.t].flat();
  const chosen = available.filter((s) => picked.includes(s.key));
  const questions = selectQuestions({
    anyOutsideRange: chosen.some((s) => { const pts = inRange(s); const last = pts[pts.length - 1]; return last.position === "above" || last.position === "below"; }),
    anyChanged: chosen.some((s) => { const pts = inRange(s).filter((p) => p.comparable); return pts.length >= 2 && pts[pts.length - 1].value !== pts[pts.length - 2].value; }),
    anyEvents: (events?.length ?? 0) > 0,
  });
  const data: SheetData = {
    name: profile.display_name,
    age: profile.date_of_birth ? ageInYears(profile.date_of_birth) : null,
    from, to, prepared: todayIST(),
    series: chosen.map((s) => ({ key: s.key, name: s.name, unit: s.unit, points: inRange(s).slice(-5), line: inRange(s).filter((p) => chartPoints(s).includes(p)) })),
    events: events ?? [],
    // Taking on the sheet's end date, or stopped within its period.
    medicines: medicineList(medEvents ?? []).filter((m) => !m.stopped || m.stopped >= from),
    questions,
  };
  const shareText = [`${profile.display_name} · lab results ${formatDate(from)} to ${formatDate(to)}`, ...chosen.map((s) => `${s.name}: ${inRange(s).slice(-5).map((p) => `${pointText(p)}${p.comparable && s.unit ? ` ${s.unit}` : ""} (${formatDate(p.date)})`).join(", ")}`)].join("\n");
  return { data, available, picked, shareText };
}

export function SheetArticle({ data }: { data: SheetData }) {
  return (
    <article id="sheet" className="rounded-block border-2 border-track p-5 md:p-8 print:rounded-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-ink pb-3">
        <div>
          <p className="font-display text-2xl font-bold print:text-[18pt]">{data.name}</p>
          <p className="text-sm text-muted print:text-[9pt]">{data.age !== null ? `Age ${data.age} · ` : ""}Lab results {formatDate(data.from)} to {formatDate(data.to)}</p>
        </div>
        <p className="text-sm text-muted print:text-[9pt]">Prepared {formatDate(data.prepared)} with Report Tracker</p>
      </header>

      <ul className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2 print:grid-cols-2 print:gap-y-3">
        {data.series.map((s) => {
          const last = s.points[s.points.length - 1];
          const band = last.comparable && (last.refLow !== null || last.refHigh !== null) ? { low: last.refLow, high: last.refHigh } : null;
          return (
            <li key={s.key} className="break-inside-avoid border-b border-line pb-3">
              <p className="font-bold print:text-[10pt]">{s.name}{s.unit && <span className="font-normal text-muted"> · {s.unit}</span>}</p>
              {s.line.length > 0 && <div className="mt-1 max-w-sm print:max-w-[62mm]"><MiniTrend points={s.line} band={band} /></div>}
              <table className="mt-1 w-full text-sm print:text-[9pt]">
                <thead className="sr-only"><tr><th>Date</th><th>Result</th><th>Position</th></tr></thead>
                <tbody>
                  {s.points.map((p) => (
                    <tr key={p.resultId}>
                      <td className="py-0.5 text-muted">{formatDate(p.date)}</td>
                      <td className="py-0.5 text-right font-bold">{p.comparable ? pointText(p) : `${p.rawValue}${p.rawUnit ? ` ${p.rawUnit}` : ""}`}</td>
                      <td className="w-[38%] py-0.5 pl-3 text-muted">{p.position ? `${p.position} range` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-sm text-muted print:text-[8pt]">Range on the latest report: {rangeText(last) ?? "none printed"}</p>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2 print:grid-cols-2">
        {!!data.medicines?.length && (
          <section className="break-inside-avoid">
            <h3 className="font-display font-bold print:text-[11pt]">Medicines and supplements (as entered)</h3>
            <ul className="mt-1 text-sm print:text-[9pt]">{data.medicines.map((m) => <li key={m.name} className="py-0.5"><strong>{m.name}</strong>{m.dose ? ` · ${m.dose}` : ""} <span className="text-muted">({m.stopped ? `stopped ${formatDate(m.stopped)}` : m.since ? `since ${formatDate(m.since)}` : "taking"})</span></li>)}</ul>
          </section>
        )}
        <section className="break-inside-avoid">
          <h3 className="font-display font-bold print:text-[11pt]">My notes in this period</h3>
          {data.events.length ? (
            <ul className="mt-1 text-sm print:text-[9pt]">{data.events.map((e) => <li key={e.id} className="py-0.5"><span className="text-muted">{formatDate(e.event_date)}</span> · {e.label} <span className="text-muted">({EVENT_TYPES[e.type as keyof typeof EVENT_TYPES]})</span></li>)}</ul>
          ) : <p className="mt-1 text-sm text-muted print:text-[9pt]">None recorded.</p>}
        </section>
        <section className="break-inside-avoid">
          <h3 className="font-display font-bold print:text-[11pt]">Questions I want to ask</h3>
          <ol className="mt-1 list-decimal pl-5 text-sm print:text-[9pt]">{data.questions.map((x) => <li key={x} className="py-0.5">{x}</li>)}</ol>
        </section>
      </div>
      <p className="mt-4 border-t border-line pt-3 text-sm text-muted print:text-[8pt]">&ldquo;Range&rdquo; always means the range printed on that lab report. Values are shown as confirmed by the patient or caregiver from the original reports.</p>
      <Disclaimer className="mt-1 print:text-[8pt]" />
    </article>
  );
}
