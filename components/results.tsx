import Link from "next/link";
import { Icon } from "./icon";
import { PositionTag, Ruler } from "./ui";
import type { Point, Series } from "@/lib/supabase/confirmed";
import { formatDate, formatMonth, formatNumber } from "@/lib/format";
import { DIRECTION_WORDS } from "@/lib/strings";

export function pointText(p: Point): string {
  return p.value !== null ? `${p.comparator ?? ""}${formatNumber(p.value)}` : p.text ?? p.rawValue;
}

export function rangeText(p: Pick<Point, "refLow" | "refHigh" | "refText">): string | null {
  if (p.refLow !== null && p.refHigh !== null) return `${formatNumber(p.refLow)}–${formatNumber(p.refHigh)}`;
  if (p.refHigh !== null) return `Below ${formatNumber(p.refHigh)}`;
  if (p.refLow !== null) return `Above ${formatNumber(p.refLow)}`;
  return p.refText;
}

export function changeText(s: Series): string {
  if (!s.previous || !s.direction) return s.points.length > 1 ? "" : "First result";
  return `${DIRECTION_WORDS[s.direction]} ${formatNumber(s.previous.value!)} on ${formatDate(s.previous.date)}`;
}

export function ResultBlock({ s, profileId }: { s: Series; profileId: string }) {
  const p = s.latest;
  const range = rangeText(p);
  const change = changeText(s);
  return (
    <li>
      <Link href={`/p/${profileId}/t/${s.key}`} className="block h-full rounded-block bg-surface p-5 transition-transform duration-200 hover:-translate-y-0.5">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-lg font-bold leading-snug">{s.name}</p>
          <p className="shrink-0 text-right">
            <span className="font-display text-4xl font-bold leading-none">{pointText(p)}</span>
            {s.unit && <span className="block text-sm text-muted">{s.unit}</span>}
          </p>
        </div>
        {p.comparable && !p.comparator && <Ruler value={p.value!} low={p.refLow} high={p.refHigh} />}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className="flex items-center gap-3">
            <PositionTag position={p.position} />
            {s.direction && <span className="inline-flex items-center gap-1 text-sm text-muted"><Icon name={s.direction} size={16} />{change}</span>}
          </span>
          <span className="text-sm text-muted">{formatDate(p.date)}{!s.direction && change ? ` · ${change}` : ""}</span>
        </div>
        {range && <p className="mt-1 text-sm text-muted">Range on the report: {range}</p>}
      </Link>
    </li>
  );
}

// Desktop only: the last three report dates side by side (from the "Report card" direction).
export function SideBySide({ series, profileId }: { series: Series[]; profileId: string }) {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort().slice(-3);
  if (dates.length < 2) return null;
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b-2 border-ink text-sm">
          <th scope="col" className="py-2 font-bold">Test</th>
          {dates.map((d, i) => <th key={d} scope="col" className={`w-36 py-2 pr-3 text-right font-bold ${i === dates.length - 1 ? "" : "text-muted"}`}>{formatMonth(d)}</th>)}
        </tr>
      </thead>
      <tbody>
        {series.map((s) => (
          <tr key={s.key} className="border-b border-line">
            <th scope="row" className="py-3 pr-4 font-normal">
              <Link href={`/p/${profileId}/t/${s.key}`} className="font-bold underline decoration-track decoration-2 underline-offset-4 hover:decoration-petrol">{s.name}</Link>
              {s.unit && <span className="block text-sm text-muted">{s.unit}</span>}
            </th>
            {dates.map((d, i) => {
              const p = [...s.points].reverse().find((x) => x.date === d);
              const outside = p?.position === "above" || p?.position === "below";
              return (
                <td key={d} className={`py-3 pr-3 text-right align-middle ${i === dates.length - 1 ? "bg-sun-soft" : ""}`}>
                  {p ? (
                    <>
                      <span className={i === dates.length - 1 ? "font-display text-xl font-bold" : "text-muted"}>{pointText(p)}</span>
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
  );
}
