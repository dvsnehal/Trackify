import Link from "next/link";
import { Icon } from "../icons";
import { categories, rangeLabel, reportDates, tests } from "../data";
import { formatMonth, formatNumber } from "@/lib/format";
import { rangePosition } from "@/lib/domain/trends";
import { focus, primaryBtn, Shell, slabFont } from "./ui";

// The home screen is a report card: tests down the side, the last three reports across the top,
// the way a doctor writes results side by side.
export default function ReportCardHome() {
  const cols = "grid grid-cols-[minmax(0,1fr)_62px_62px_72px] md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_120px_120px_140px]";
  return (
    <Shell>
      <div className="md:flex md:items-end md:justify-between">
        <div>
          <h1 className={`${slabFont} text-[32px] font-bold leading-tight md:text-[44px]`}>Sunita Rao</h1>
          <p className="mt-1 text-[var(--muted)]">Mother · 9 tests across 5 reports</p>
        </div>
        <button type="button" className={`${primaryBtn} mt-5 w-full md:mt-0 md:w-auto`}><Icon name="plus" />Add report</button>
      </div>

      <div className={`${cols} sticky top-0 z-10 mt-8 items-end border-b-[3px] border-[var(--ink)] bg-white pb-2 text-[13px] font-bold`}>
        <span>Test</span>
        <span className="hidden text-[var(--muted)] md:block">Range on latest report</span>
        {reportDates.map((d, i) => (
          <span key={d} className={`pr-2 text-right leading-tight ${i === 2 ? "" : "text-[var(--muted)]"}`}>
            {formatMonth(d).split(" ")[0]}<br />{formatMonth(d).split(" ")[1]}
          </span>
        ))}
      </div>

      {categories.map((c) => (
        <section key={c} aria-labelledby={`c-${c}`}>
          <h2 id={`c-${c}`} className={`${slabFont} mt-6 text-[19px] font-bold`}>{c}</h2>
          <ul>
            {tests.filter((t) => t.category === c).map((t) => (
              <li key={t.id} className="border-b border-[var(--line)]">
                <Link href="/dev/directions/reportcard/trend" className={`${cols} items-center py-3 hover:bg-[var(--soft)] ${focus}`}>
                  <span className="min-w-0 pr-2">
                    <span className="block text-[17px] font-bold leading-snug">{t.name}</span>
                    <span className="block text-[13px] text-[var(--muted)]">{t.unit}<span className="md:hidden"> · {t.refText ? "several bands" : rangeLabel(t)}</span></span>
                  </span>
                  <span className="hidden pr-4 text-[14px] text-[var(--muted)] md:block">{rangeLabel(t)}</span>
                  {t.values.map((v, i) => {
                    const pos = v === null ? null : rangePosition(v, null, t.refLow, t.refHigh);
                    const outside = pos === "above" || pos === "below";
                    return (
                      <span key={i} className={`flex h-full flex-col items-end justify-center py-1 pl-1 pr-2 text-right ${i === 2 ? "bg-[var(--gold-soft)]" : ""}`}>
                        <span className={`${i === 2 ? `${slabFont} text-[22px] font-bold` : "text-[16px] text-[var(--muted)]"}`}>{v === null ? "–" : formatNumber(v)}</span>
                        {v === null ? <span className="sr-only">not tested</span> : outside ? (
                          <span className={`inline-flex items-center text-[12px] font-bold ${pos === "above" ? "text-[var(--above)]" : "text-[var(--below)]"}`}>
                            <Icon name={pos === "above" ? "up" : "down"} size={13} />{pos === "above" ? "Above" : "Below"}
                          </span>
                        ) : null}
                      </span>
                    );
                  })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-[var(--muted)]">
        <span className="inline-flex items-center gap-1 font-bold text-[var(--above)]"><Icon name="up" size={14} />Above</span>
        <span className="inline-flex items-center gap-1 font-bold text-[var(--below)]"><Icon name="down" size={14} />Below</span>
        <span>the range printed on that report. No mark means within range, or the report gave several bands.</span>
      </p>
    </Shell>
  );
}
