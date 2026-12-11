import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { ProfileTabs } from "@/components/app-hero";
import { changeText, chartPoints, latestBand, pointText, rangeText } from "@/components/results";
import { TrendChart } from "@/components/trend-chart";
import { Block, ButtonLink, H1, H2, Notice, Page, PositionTag, Ruler } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/format";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";
import { EVENT_TYPES } from "@/lib/strings";
import { aroundThisTime, parseThresholds, unitMismatches } from "@/lib/domain/trends";

const ts = (d: string) => Date.parse(`${d}T12:00:00+05:30`);

export default async function TestDetail({ params }: { params: Promise<{ profileId: string; key: string }> }) {
  const { profileId, key } = await params;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  const [series, { data: events }] = await Promise.all([
    getSeries(ctx.supabase, profile.id),
    ctx.supabase.from("treatment_events").select("id, event_date, type, label").eq("profile_id", profile.id).order("event_date"),
  ]);
  const s = series.find((x) => x.key === decodeURIComponent(key));
  if (!s) notFound();

  const chartable = chartPoints(s);
  const mismatched = unitMismatches(s.points, s.unit); // never joined into one line
  const left = s.points.filter((x) => !chartable.includes(x) && !(x.value !== null && x.unit !== s.unit)).length;
  const p = s.latest;
  const range = rangeText(p);
  const ranges = new Set(chartable.map((x) => `${x.refLow}|${x.refHigh}`));
  const band = latestBand(s);
  // "Non-diabetic < 5.7 / Pre-diabetic 5.7 - 6.4 / ..." -> labelled lines, only when it parses cleanly.
  const thresholds = !band && p.comparable ? parseThresholds(p.refText) ?? [] : [];
  const rows = [...s.points].reverse();
  const around = aroundThisTime(s, series, events ?? []);
  const change = changeText(s);

  return (
    <Page hero={<>
      <ButtonLink href={`/p/${profile.id}/results`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}&rsquo;s results</ButtonLink>
      <div className="mt-4 md:grid md:grid-cols-2 md:items-end md:gap-12">
        <div><H1>{s.name}</H1>{s.description && <p className="mt-2 text-white/85">{s.description}</p>}</div>
        <div className="mt-6 md:mt-0">
          <p><span className="font-display text-6xl font-bold leading-none">{pointText(p)}</span><span className="ml-2 text-lg text-white/85">{s.unit ? `${s.unit} · ` : ""}{formatDate(p.date)}</span></p>
          {p.comparable && !p.comparator && <Ruler value={p.value!} low={p.refLow} high={p.refHigh} onDark />}
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><PositionTag position={p.position} onDark />{range && <span className="text-sm text-white/85">Range on the report: {range}</span>}</p>
        </div>
      </div>
    </>}>
      <div className="space-y-9">
        <ProfileTabs profileId={profile.id} current="results" />
        {(change || p.position) && (
          <p className="max-w-[60ch] text-lg">
            {change && change !== "First result" ? `${change}. ` : ""}
            {p.position ? `It is ${p.position} the range printed on your report${range ? ` (${range})` : ""}.` : ""}
          </p>
        )}

        {chartable.length >= 1 ? (
          <section aria-label="Chart" className="rounded-block border-2 border-surface p-3 md:p-6">
            <TrendChart name={s.name} unit={s.unit} band={band} thresholds={thresholds}
              points={chartable.map((x) => ({ t: ts(x.date), date: x.date, value: x.value!, lab: x.lab, label: pointText(x), range: rangeText(x) }))}
              events={(events ?? []).map((e) => ({ t: ts(e.event_date), label: e.label }))} />
            {chartable.length === 1 && <p className="mt-2 text-muted">First result, the trend starts with your next report.</p>}
            {band && ranges.size > 1 && <p className="mt-2 text-sm text-muted">The shaded band is the range printed on your latest report. Earlier reports printed a different range: tap a point to see that report&rsquo;s range, or see the table.</p>}
            {thresholds.length > 0 && <p className="mt-2 text-sm text-muted">Lines show the thresholds printed on your latest report: {p.refText}</p>}
          </section>
        ) : (
          <Notice>These results aren&rsquo;t numbers, so there is no chart. They are listed below.</Notice>
        )}
        {mismatched.length > 0 && (
          <Notice tone="attention">Some results were reported in a different unit ({mismatched.join(", ")}) from the latest one ({s.unit ?? "no unit"}). They are not joined to this line; they are in the table below as printed.</Notice>
        )}
        {left > 0 && chartable.length > 0 && (
          <Notice tone="attention">{left} {left === 1 ? "result is" : "results are"} not on the chart because {left === 1 ? "it was" : "they were"} reported as a limit such as &ldquo;less than&rdquo;, or not as a number. {left === 1 ? "It is" : "They are"} in the table below as printed.</Notice>
        )}

        {around && (around.notes.length > 0 || around.others.length > 0) && (
          <section aria-labelledby="around" className="rounded-block bg-surface p-5">
            <H2 id="around">What else changed around this time</H2>
            <p className="mt-1 text-sm text-muted">Between {formatDate(around.from)} and {formatDate(around.to)}. Listed by date only; this does not say one thing led to another.</p>
            <ul className="mt-3 space-y-1.5">
              {around.notes.map((n) => <li key={`${n.event_date}-${n.label}`} className="flex gap-2"><Icon name="flag" size={18} className="mt-0.5 shrink-0" /><span><span className="text-muted">{formatDate(n.event_date)}:</span> {n.label}</span></li>)}
              {around.others.map((o) => (
                <li key={o.key} className="flex gap-2"><Icon name={o.direction ?? "same"} size={18} className="mt-0.5 shrink-0" />
                  <span><a href={`/p/${profile.id}/t/${o.key}`} className="font-semibold underline decoration-track decoration-2 underline-offset-4">{o.name}</a>: {pointText(o.previous!)} to {pointText(o.latest)}{o.unit ? ` ${o.unit}` : ""} <span className="text-muted">({formatDate(around.to)} report)</span></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="grid gap-9 md:grid-cols-[1.5fr_1fr]">
          <section aria-labelledby="vals">
            <H2 id="vals" count={rows.length}>Every result</H2>
            <table className="mt-3 w-full text-left">
              <thead className="text-sm text-muted">
                <tr><th scope="col" className="py-2 font-semibold">Date</th><th scope="col" className="py-2 text-right font-semibold">Result</th><th scope="col" className="py-2 pl-5 font-semibold">Against that report&rsquo;s range</th></tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.resultId} className="border-t-2 border-surface align-top">
                    <th scope="row" className="py-4 font-normal"><a className="underline decoration-track decoration-2 underline-offset-4 hover:decoration-petrol" href={`/reports/${x.reportId}`}>{formatDate(x.date)}</a>{x.lab && <span className="block text-sm text-muted">{x.lab}</span>}</th>
                    <td className="py-4 text-right">
                      <span className="font-display text-2xl font-bold">{x.comparable ? pointText(x) : x.rawValue}</span>
                      {!x.comparable && x.rawUnit && <span className="block text-sm text-muted">{x.rawUnit}</span>}
                    </td>
                    <td className="py-4 pl-5"><PositionTag position={x.position} /><span className="block text-sm text-muted">{rangeText(x) ?? "No range printed"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section aria-labelledby="ev">
            <H2 id="ev">What you noted</H2>
            {events?.length ? (
              <ul className="mt-3 space-y-3">
                {[...events].reverse().map((e) => (
                  <li key={e.id}><Block className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sun"><Icon name="flag" /></span>
                    <span><span className="block font-bold">{e.label}</span><span className="text-sm text-muted">{EVENT_TYPES[e.type as keyof typeof EVENT_TYPES]} · {formatDate(e.event_date)}</span></span>
                  </Block></li>
                ))}
              </ul>
            ) : <p className="mt-3 text-muted">Nothing yet. Notes such as &ldquo;dose changed&rdquo; appear as markers on the chart.</p>}
            <ButtonLink href={`/p/${profile.id}/results/timeline`} variant="secondary" icon="plus" className="mt-4">Add a note to the timeline</ButtonLink>
          </section>
        </div>
        {p.comparable && s.previous && <p className="sr-only">Previous result {formatNumber(s.previous.value!)} on {formatDate(s.previous.date)}.</p>}
      </div>
    </Page>
  );
}
