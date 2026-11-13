import Link from "next/link";
import { Icon } from "../../icons";
import { ResponsiveTrendChart } from "../../chart";
import { latest, positionWords, trend } from "../../data";
import { formatDate, formatNumber } from "@/lib/format";
import { rangePosition } from "@/lib/domain/trends";
import { chartTheme, displayFont, focus, Ruler, Shell, Status } from "../ui";

export default function GaugeTrend() {
  const { test, points, events } = trend;
  const rows = [...points].reverse();
  return (
    <Shell
      hero={
        <>
          <Link href="/dev/directions/gauge" className={`inline-flex min-h-12 items-center gap-2 rounded-full text-[16px] font-semibold ${focus}`}><Icon name="back" />Sunita&rsquo;s results</Link>
          <div className="mt-5 md:grid md:grid-cols-2 md:items-end md:gap-12">
            <div>
              <h1 className={`${displayFont} text-[40px] font-bold leading-[1.05] md:text-[56px]`}>{test.name}</h1>
              <p className="text-[17px] text-white/85">{test.full}</p>
            </div>
            <div className="mt-6 md:mt-0">
              <p><span className={`${displayFont} text-[64px] font-bold leading-none`}>{formatNumber(rows[0].value)}</span><span className="ml-2 text-[18px] text-white/85">{test.unit} · {formatDate(rows[0].date)}</span></p>
              <Ruler t={test} value={rows[0].value} dark />
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><Status l={latest(test)} dark /><span className="text-[15px] text-white/85">Range on the report {formatNumber(test.refLow!)}–{formatNumber(test.refHigh!)}</span></p>
            </div>
          </div>
        </>
      }
    >
      <p className="max-w-[60ch] text-[18px]">Down from {formatNumber(rows[1].value)} on {formatDate(rows[1].date)}. It is within the range printed on your report.</p>
      <section aria-label="Chart" className="mt-6 rounded-[22px] border-2 border-[var(--surface)] p-3 md:p-6"><ResponsiveTrendChart theme={chartTheme} /></section>

      <div className="mt-9 grid gap-9 md:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="vals">
          <h2 id="vals" className={`${displayFont} text-[22px] font-bold`}>Every result</h2>
          <table className="mt-3 w-full text-left">
            <thead className="sr-only"><tr><th scope="col">Date</th><th scope="col">Value</th><th scope="col">Position</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const pos = rangePosition(p.value, null, test.refLow, test.refHigh)!;
                return (
                  <tr key={p.date} className="border-b-2 border-[var(--surface)]">
                    <th scope="row" className="py-4 text-[16px] font-normal text-[var(--muted)]">{formatDate(p.date)}</th>
                    <td className={`${displayFont} py-4 text-right text-[24px] font-bold`}>{formatNumber(p.value)}</td>
                    <td className={`py-4 pl-5 text-[15px] font-bold ${pos === "above" ? "text-[var(--above)]" : pos === "below" ? "text-[var(--below)]" : "text-[var(--within)]"}`}>
                      <span className="inline-flex items-center gap-1.5"><Icon name={pos === "above" ? "up" : pos === "below" ? "down" : "check"} size={18} />{positionWords[pos]}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section aria-labelledby="ev">
          <h2 id="ev" className={`${displayFont} text-[22px] font-bold`}>What you noted</h2>
          <ul className="mt-3 space-y-3">
            {events.map((e) => (
              <li key={e.date} className="flex items-center gap-3 rounded-[22px] bg-[var(--surface)] p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--sun)]"><Icon name="flag" /></span>
                <span><span className="block font-bold">{e.label}</span><span className="text-[15px] text-[var(--muted)]">{formatDate(e.date)}</span></span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Shell>
  );
}
