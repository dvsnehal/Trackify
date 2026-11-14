import { notFound } from "next/navigation";
import { ButtonLink, buttonClass, Disclaimer, H1, H2, Notice, Page } from "@/components/ui";
import { pointText, rangeText } from "@/components/results";
import { selectQuestions } from "@/lib/domain/questions";
import { ageInYears, formatDate, todayIST } from "@/lib/format";
import { getSeries, type Point, type Series } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";
import { EVENT_TYPES } from "@/lib/strings";
import { SheetActions } from "./actions";

export const metadata = { title: "Doctor visit sheet" };

// A plain SVG polyline: no client code, so print never depends on a chart library laying out.
function Sparkline({ points }: { points: Point[] }) {
  const vals = points.map((p) => p.value!);
  if (vals.length < 2) return null;
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const xy = vals.map((v, i) => [4 + (i * 92) / (vals.length - 1), 26 - ((v - min) / span) * 22] as const);
  return (
    <svg viewBox="0 0 100 30" className="h-8 w-24 shrink-0" aria-hidden="true">
      <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="#0c3b4a" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 3 : 2} fill="#0c3b4a" />)}
    </svg>
  );
}

const oneYearAgo = () => { const [y, m, d] = todayIST().split("-"); return `${Number(y) - 1}-${m}-${d}`; };

export default async function DoctorSheet({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ t?: string | string[]; from?: string; to?: string }> }) {
  const { profileId } = await params;
  const q = await searchParams;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  const isDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const from = isDate(q.from) ?? oneYearAgo();
  const to = isDate(q.to) ?? todayIST();
  const [all, { data: events }] = await Promise.all([
    getSeries(ctx.supabase, profile.id), // confirmed values only (§5.8)
    ctx.supabase.from("treatment_events").select("id, event_date, type, label").eq("profile_id", profile.id).gte("event_date", from).lte("event_date", to).order("event_date"),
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
  const shareText = [`${profile.display_name} · lab results ${formatDate(from)} to ${formatDate(to)}`, ...chosen.map((s) => `${s.name}: ${inRange(s).slice(-5).map((p) => `${pointText(p)}${p.comparable && s.unit ? ` ${s.unit}` : ""} (${formatDate(p.date)})`).join(", ")}`)].join("\n");

  return (
    <Page hero={<>
      <ButtonLink href={`/p/${profile.id}`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}&rsquo;s results</ButtonLink>
      <div className="mt-4"><H1>Doctor visit sheet</H1></div>
      <p className="mt-3 max-w-[56ch] text-white/85">One page to take to an appointment: recent results, your notes, and questions to ask.</p>
    </>}>
      <div className="space-y-9">
        {available.length === 0 ? (
          <Notice>There are no saved results between {formatDate(from)} and {formatDate(to)}. Add a report, or choose different dates below.</Notice>
        ) : null}
        <form method="get" className="no-print rounded-block bg-surface p-5">
          <H2>What to include</H2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 md:max-w-xl">
            <div><label htmlFor="from" className="mb-1 block text-sm font-semibold text-muted">From</label><input id="from" name="from" type="date" defaultValue={from} max={todayIST()} className="min-h-13 w-full rounded-field border-2 border-track bg-white px-4 text-lg" /></div>
            <div><label htmlFor="to" className="mb-1 block text-sm font-semibold text-muted">To</label><input id="to" name="to" type="date" defaultValue={to} max={todayIST()} className="min-h-13 w-full rounded-field border-2 border-track bg-white px-4 text-lg" /></div>
          </div>
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold text-muted">Tests</legend>
            <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {available.map((s) => (
                <label key={s.key} className="flex min-h-12 items-center gap-3"><input type="checkbox" name="t" value={s.key} defaultChecked={picked.includes(s.key)} className="size-6 shrink-0" />{s.name}</label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className={buttonClass("secondary", "mt-4")}>Update the sheet</button>
        </form>

        {chosen.length > 0 && <SheetActions title={`${profile.display_name}: lab results`} shareText={shareText} />}

        {chosen.length > 0 && (
          <article id="sheet" className="rounded-block border-2 border-track p-5 md:p-8 print:rounded-none print:border-0 print:p-0">
            <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-ink pb-3">
              <div>
                <p className="font-display text-2xl font-bold print:text-[18pt]">{profile.display_name}</p>
                <p className="text-sm text-muted print:text-[9pt]">{profile.date_of_birth ? `Age ${ageInYears(profile.date_of_birth)} · ` : ""}Lab results {formatDate(from)} to {formatDate(to)}</p>
              </div>
              <p className="text-sm text-muted print:text-[9pt]">Prepared {formatDate(todayIST())} with Report Tracker</p>
            </header>

            <ul className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2 print:grid-cols-2 print:gap-y-3">
              {chosen.map((s) => {
                const pts = inRange(s).slice(-5);
                const last = pts[pts.length - 1];
                return (
                  <li key={s.key} className="break-inside-avoid border-b border-line pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold print:text-[10pt]">{s.name}{s.unit && <span className="font-normal text-muted"> · {s.unit}</span>}</p>
                      <Sparkline points={pts.filter((p) => p.comparable)} />
                    </div>
                    <table className="mt-1 w-full text-sm print:text-[9pt]">
                      <thead className="sr-only"><tr><th>Date</th><th>Result</th><th>Position</th></tr></thead>
                      <tbody>
                        {pts.map((p) => (
                          <tr key={p.resultId}>
                            <td className="py-0.5 text-muted">{formatDate(p.date)}</td>
                            <td className="py-0.5 text-right font-bold">{p.comparable ? pointText(p) : `${p.rawValue}${p.rawUnit ? ` ${p.rawUnit}` : ""}`}</td>
                            <td className="w-[38%] py-0.5 pl-3 text-muted">{p.position === "above" ? "↑ above range" : p.position === "below" ? "↓ below range" : p.position === "within" ? "within range" : ""}</td>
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
              <section className="break-inside-avoid">
                <h3 className="font-display font-bold print:text-[11pt]">My notes in this period</h3>
                {events?.length ? (
                  <ul className="mt-1 text-sm print:text-[9pt]">{events.map((e) => <li key={e.id} className="py-0.5"><span className="text-muted">{formatDate(e.event_date)}</span> · {e.label} <span className="text-muted">({EVENT_TYPES[e.type as keyof typeof EVENT_TYPES]})</span></li>)}</ul>
                ) : <p className="mt-1 text-sm text-muted print:text-[9pt]">None recorded.</p>}
              </section>
              <section className="break-inside-avoid">
                <h3 className="font-display font-bold print:text-[11pt]">Questions I want to ask</h3>
                <ol className="mt-1 list-decimal pl-5 text-sm print:text-[9pt]">{questions.map((x) => <li key={x} className="py-0.5">{x}</li>)}</ol>
              </section>
            </div>
            <p className="mt-4 border-t border-line pt-3 text-sm text-muted print:text-[8pt]">&ldquo;Range&rdquo; always means the range printed on that lab report. Values are shown as confirmed by the patient or caregiver from the original reports.</p>
            <Disclaimer className="mt-1 print:text-[8pt]" />
          </article>
        )}
      </div>
    </Page>
  );
}
