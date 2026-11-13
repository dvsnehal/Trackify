import Link from "next/link";
import { Icon } from "../../icons";
import { ResponsiveTrendChart } from "../../chart";
import { trend } from "../../data";
import { formatDate, formatNumber } from "@/lib/format";
import { rangePosition } from "@/lib/domain/trends";
import { chartTheme, focus, Shell, slabFont } from "../ui";

export default function ReportCardTrend() {
  const { test, points, events, lab } = trend;
  const rows = [...points].reverse();
  // one chronological record: reports and the user's own notes, newest first
  const record = [
    ...rows.map((p) => ({ date: p.date, kind: "result" as const, value: p.value })),
    ...events.map((e) => ({ date: e.date, kind: "event" as const, label: e.label })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <Shell>
      <Link href="/dev/directions/reportcard" className={`inline-flex min-h-12 items-center gap-2 text-[16px] font-bold ${focus}`}><Icon name="back" />Report card</Link>
      <div className="mt-2 grid gap-5 md:grid-cols-[1fr_auto] md:items-stretch">
        <div>
          <h1 className={`${slabFont} text-[34px] font-bold leading-tight md:text-[48px]`}>{test.name}</h1>
          <p className="text-[var(--muted)]">{test.full} · measured in {test.unit}</p>
          <p className="mt-4 max-w-[56ch] text-[18px]">Down from {formatNumber(rows[1].value)} on {formatDate(rows[1].date)}. It is within the range printed on your report ({formatNumber(test.refLow!)}–{formatNumber(test.refHigh!)}).</p>
        </div>
        <p className="flex items-baseline gap-3 bg-[var(--gold)] px-5 py-4 md:flex-col md:items-end md:justify-center md:gap-0 md:px-8">
          <span className={`${slabFont} text-[60px] font-bold leading-none md:text-[76px]`}>{formatNumber(rows[0].value)}</span>
          <span className="text-[16px] font-bold">{test.unit}<span className="font-normal"> · {formatDate(rows[0].date)}</span></span>
        </p>
      </div>

      <section aria-label="Chart" className="mt-7 border-y-[3px] border-[var(--ink)] py-4"><ResponsiveTrendChart theme={chartTheme} /></section>

      <section className="mt-8" aria-labelledby="rec">
        <h2 id="rec" className={`${slabFont} text-[22px] font-bold`}>The record</h2>
        <table className="mt-2 w-full text-left">
          <thead className="text-[13px]"><tr className="border-b-[3px] border-[var(--ink)]"><th scope="col" className="py-2 font-bold">Date</th><th scope="col" className="py-2 text-right font-bold">Result</th><th scope="col" className="py-2 pl-5 font-bold">Against the report&rsquo;s range</th><th scope="col" className="hidden py-2 font-bold md:table-cell">Lab</th></tr></thead>
          <tbody>
            {record.map((r) =>
              r.kind === "event" ? (
                <tr key={r.date} className="border-b border-[var(--line)] bg-[var(--soft)]">
                  <th scope="row" className="py-3 pl-2 text-[15px] font-normal">{formatDate(r.date)}</th>
                  <td colSpan={3} className="py-3 pl-5 font-bold text-[var(--below)]"><span className="inline-flex items-center gap-2"><Icon name="flag" size={18} />You noted: {r.label}</span></td>
                </tr>
              ) : (
                <tr key={r.date} className="border-b border-[var(--line)]">
                  <th scope="row" className="py-4 text-[16px] font-normal">{formatDate(r.date)}</th>
                  <td className={`${slabFont} py-4 text-right text-[22px] font-bold`}>{formatNumber(r.value)}</td>
                  <td className="py-4 pl-5 text-[15px]">
                    {(() => {
                      const pos = rangePosition(r.value, null, test.refLow, test.refHigh)!;
                      return pos === "within" ? <span className="inline-flex items-center gap-1 text-[var(--muted)]"><Icon name="check" size={16} />Within</span>
                        : <span className={`inline-flex items-center gap-1 font-bold ${pos === "above" ? "text-[var(--above)]" : "text-[var(--below)]"}`}><Icon name={pos === "above" ? "up" : "down"} size={16} />{pos === "above" ? "Above" : "Below"}</span>;
                    })()}
                  </td>
                  <td className="hidden py-4 text-[15px] text-[var(--muted)] md:table-cell">{lab}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </section>
    </Shell>
  );
}
