import Link from "next/link";
import { Icon } from "./icon";
import { MiniTrend } from "./mini-trend";
import type { Point, Series } from "@/lib/supabase/confirmed";
import { formatDate, formatMonth, formatNumber } from "@/lib/format";
import { DIRECTION_WORDS, RANGE_CHIP } from "@/lib/strings";
import type { Position } from "@/lib/domain/trends";

export function pointText(p: Point): string {
  return p.value !== null ? `${p.comparator ?? ""}${formatNumber(p.value)}` : p.text ?? p.rawValue;
}

// A two-sided range is rebuilt from numbers (so it is in the same unit as the value). Anything
// else quotes the report's own words: "< 200" and "up to 200" are not the same statement, and we
// do not paraphrase them. `converted` = the value was changed to another unit, so the printed
// text no longer matches and a neutral rebuilt form is used.
export function rangeText(p: Pick<Point, "refLow" | "refHigh" | "refText"> & { converted?: boolean }): string | null {
  if (p.refLow !== null && p.refHigh !== null) return `${formatNumber(p.refLow)}–${formatNumber(p.refHigh)}`;
  if (p.refText && !p.converted) return p.refText;
  if (p.refHigh !== null) return `Up to ${formatNumber(p.refHigh)}`;
  if (p.refLow !== null) return `From ${formatNumber(p.refLow)}`;
  return p.refText;
}

export function changeText(s: Series): string {
  if (!s.previous || !s.direction) return s.points.length > 1 ? "" : "First result";
  return `${DIRECTION_WORDS[s.direction]} ${formatNumber(s.previous.value!)} on ${formatDate(s.previous.date)}`;
}

export const chartPoints = (s: Series) => s.points.filter((p) => p.comparable && !p.comparator); // "<0.5" is a limit, not a measurement

// The range printed on the latest report, when it has numbers (§5.3). Never a "standard" range.
export function latestBand(s: Series): { low: number | null; high: number | null } | null {
  const p = s.latest;
  return p.comparable && (p.refLow !== null || p.refHigh !== null) ? { low: p.refLow, high: p.refHigh } : null;
}

// Neutral wording only: "Below the report's range", never good/bad (§5.2). Icon + words, not colour alone.
export function RangeChip({ position }: { position: Position | null }) {
  if (!position) return null;
  const tone = position === "above" ? "text-above" : position === "below" ? "text-below" : "text-within";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
      <Icon name={position === "above" ? "up" : position === "below" ? "down" : "check"} size={14} />{RANGE_CHIP[position]}
    </span>
  );
}

function Delta({ d, since }: { d: number; since: string }) {
  if (d === 0) return <span>No change since {since}</span>;
  return <span><span aria-hidden="true">{d > 0 ? "▲" : "▼"}</span><span className="sr-only">{d > 0 ? "Up" : "Down"}</span> {formatNumber(Math.abs(d))} since {since}</span>;
}

// "▲ 3.6 since 12 Mar 2026 · ▲ 15.1 since first result (Mar 2025)"
export function ChangeLine({ s }: { s: Series }) {
  if (!s.previous || s.latest.value === null) return null;
  const first = chartPoints(s)[0];
  return (
    <>
      <Delta d={s.latest.value - s.previous.value!} since={formatDate(s.previous.date)} />
      {first && first !== s.previous && <> · <Delta d={s.latest.value - first.value!} since={`first result (${formatMonth(first.date)})`} /></>}
    </>
  );
}

// profileId null = read-only (the example space): same card, no link.
function CardFrame({ href, children }: { href: string | null; children: React.ReactNode }) {
  const cls = "flex h-full flex-col rounded-block bg-surface p-4";
  return href ? <Link href={href} className={`${cls} transition-transform duration-200 hover:-translate-y-0.5`}>{children}</Link> : <div className={cls}>{children}</div>;
}

export function TrendCard({ s, profileId }: { s: Series; profileId: string | null }) {
  const p = s.latest;
  const pts = chartPoints(s);
  const range = rangeText(p);
  return (
    <li>
      <CardFrame href={profileId ? `/p/${profileId}/t/${s.key}` : null}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold leading-snug [overflow-wrap:anywhere]">{s.name}</p>
            <p className="text-sm text-muted">{formatDate(p.date)}</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="font-display text-3xl font-bold leading-none">{pointText(p)}</span>
            {s.unit && <span className="block text-sm text-muted">{s.unit}</span>}
          </p>
        </div>
        {pts.length > 0 && <div className="mt-2"><MiniTrend points={pts} band={latestBand(s)} /></div>}
        {s.points.length === 1 && <p className="text-sm text-muted">First result, the trend starts with your next report</p>}
        {s.previous && <p className="text-sm"><ChangeLine s={s} /></p>}
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-sm text-muted">
          <span>{s.points.length} {s.points.length === 1 ? "result" : "results"}</span>
          <RangeChip position={p.position} />
          {!p.position && range && <span className="[overflow-wrap:anywhere]">Report&rsquo;s range: {range}</span>}
        </p>
      </CardFrame>
    </li>
  );
}

// Every saved report, oldest left, newest right. On phones it scrolls sideways with the test name
// column pinned. Outside the report's range = arrow + word + light tint, never colour alone.
export function SideBySide({ series, profileId }: { series: Series[]; profileId: string }) {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort();
  if (dates.length < 2) return null;
  return (
    <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <table className="w-full min-w-max text-left">
        <thead>
          <tr className="border-b-2 border-ink text-sm">
            <th scope="col" className="sticky left-0 z-10 bg-white py-2 pr-4 font-bold">Test</th>
            {dates.map((d, i) => <th key={d} scope="col" className={`whitespace-nowrap px-3 py-2 text-right font-bold ${i === dates.length - 1 ? "" : "text-muted"}`}>{formatDate(d)}</th>)}
          </tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.key} className="border-b border-line">
              <th scope="row" className="sticky left-0 z-10 max-w-40 bg-white py-3 pr-4 font-normal md:max-w-64">
                <Link href={`/p/${profileId}/t/${s.key}`} className="font-bold underline decoration-track decoration-2 underline-offset-4 hover:decoration-petrol">{s.name}</Link>
                {s.unit && <span className="block text-sm text-muted">{s.unit}</span>}
              </th>
              {dates.map((d, i) => {
                const p = [...s.points].reverse().find((x) => x.date === d);
                const outside = p?.position === "above" || p?.position === "below";
                return (
                  <td key={d} className={`px-3 py-3 text-right align-middle ${outside ? "bg-sun-soft" : ""}`}>
                    {p ? (
                      <>
                        <span className={i === dates.length - 1 ? "font-display text-xl font-bold" : ""}>{p.comparable ? pointText(p) : p.rawValue}</span>
                        {outside && <span className={`flex items-center justify-end gap-0.5 text-sm font-bold ${p.position === "above" ? "text-above" : "text-below"}`}><Icon name={p.position === "above" ? "up" : "down"} size={14} />{p.position === "above" ? "Above" : "Below"}</span>}
                      </>
                    ) : <span className="text-muted" aria-label="not tested">–</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
