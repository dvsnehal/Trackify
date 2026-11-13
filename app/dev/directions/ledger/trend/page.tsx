import Link from "next/link";
import { Icon } from "../../icons";
import { ResponsiveTrendChart } from "../../chart";
import { DISCLAIMER, trend } from "../../data";
import { formatDate, formatNumber } from "@/lib/format";
import { rangePosition } from "@/lib/domain/trends";
import { chartTheme, Shell, focus } from "../ui";

const words = { within: "Within range", above: "Above range", below: "Below range" };

export default function LedgerTrend() {
  const { test, points, events } = trend;
  const rows = [...points].reverse();
  return (
    <Shell>
      <Link href="/dev/directions/ledger" className={`inline-flex min-h-12 items-center gap-2 text-[16px] font-semibold ${focus}`}><Icon name="back" />All results</Link>
      <div className="mt-3 lg:flex lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[30px] font-bold leading-tight tracking-tight lg:text-[38px]">{test.name}</h1>
          <p className="text-[var(--muted)]">{test.full}</p>
        </div>
        <p className="mt-4 lg:mt-0 lg:text-right">
          <span className="text-[52px] font-bold leading-none tracking-tight">{formatNumber(rows[0].value)}</span>
          <span className="ml-2 text-[18px] text-[var(--muted)]">{test.unit}</span>
          <span className="block text-[15px] text-[var(--muted)]">{formatDate(rows[0].date)}</span>
        </p>
      </div>
      <p className="mt-5 max-w-[62ch] border-l-0 text-[17px]">
        Down from {formatNumber(rows[1].value)} on {formatDate(rows[1].date)}. It is within the range printed on your report ({formatNumber(test.refLow!)}–{formatNumber(test.refHigh!)}).
      </p>

      <section aria-label="Chart" className="mt-7 rounded-md border border-[var(--line)] bg-[var(--surface)] p-3 lg:p-6">
        <ResponsiveTrendChart theme={chartTheme} />
      </section>

      <section className="mt-9" aria-labelledby="all-values">
        <h2 id="all-values" className="border-b-2 border-[var(--ink)] pb-2 text-[18px] font-bold">All values</h2>
        <table className="w-full text-left text-[16px]">
          <thead className="text-[13px] text-[var(--muted)]">
            <tr><th scope="col" className="py-3 font-semibold">Date</th><th scope="col" className="py-3 text-right font-semibold">Value</th><th scope="col" className="hidden py-3 pl-8 font-semibold sm:table-cell">Report&rsquo;s range</th><th scope="col" className="py-3 pl-4 font-semibold">Position</th></tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const pos = rangePosition(p.value, null, test.refLow, test.refHigh)!;
              return (
                <tr key={p.date} className="border-t border-[var(--line)]">
                  <th scope="row" className="py-4 font-normal">{formatDate(p.date)}</th>
                  <td className="py-4 text-right text-[18px] font-bold">{formatNumber(p.value)}</td>
                  <td className="hidden py-4 pl-8 text-[var(--muted)] sm:table-cell">{formatNumber(test.refLow!)}–{formatNumber(test.refHigh!)}</td>
                  <td className={`py-4 pl-4 text-[14px] font-semibold ${pos === "above" ? "text-[var(--above)]" : pos === "below" ? "text-[var(--below)]" : "text-[var(--muted)]"}`}>
                    <span className="inline-flex items-center gap-1"><Icon name={pos === "above" ? "up" : pos === "below" ? "down" : "check"} size={16} />{words[pos]}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="mt-9" aria-labelledby="events">
        <h2 id="events" className="border-b-2 border-[var(--ink)] pb-2 text-[18px] font-bold">Treatment timeline</h2>
        <ul>
          {events.map((e) => (
            <li key={e.date} className="flex items-center gap-3 border-b border-[var(--line)] py-4">
              <Icon name="flag" className="text-[var(--above)]" />
              <span className="font-semibold">{e.label}</span>
              <span className="ml-auto text-[15px] text-[var(--muted)]">{formatDate(e.date)}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="sr-only">{DISCLAIMER}</p>
    </Shell>
  );
}
