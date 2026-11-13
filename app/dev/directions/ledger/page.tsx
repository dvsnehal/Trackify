import Link from "next/link";
import { Icon } from "../icons";
import { categories, directionWords, latest, tests } from "../data";
import { formatNumber } from "@/lib/format";
import { primaryBtn, Shell, Status, focus } from "./ui";

export default function LedgerHome() {
  return (
    <Shell>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[30px] font-bold leading-tight tracking-tight lg:text-[38px]">Sunita&rsquo;s results</h1>
          <p className="mt-1 text-[var(--muted)]">9 tests from 5 reports. Latest report 14 Sep 2026.</p>
        </div>
        <button type="button" className={`${primaryBtn} w-full lg:w-auto`}><Icon name="plus" />Add report</button>
      </div>

      {categories.map((c) => (
        <section key={c} className="mt-9" aria-labelledby={`cat-${c}`}>
          <div className="flex items-baseline justify-between border-b-2 border-[var(--ink)] pb-2">
            <h2 id={`cat-${c}`} className="text-[18px] font-bold">{c}</h2>
            <p className="hidden text-[13px] text-[var(--muted)] lg:block">Range printed on the report</p>
          </div>
          <ul>
            {tests.filter((t) => t.category === c).map((t) => {
              const l = latest(t);
              return (
                <li key={t.id} className="border-b border-[var(--line)]">
                  <Link href="/dev/directions/ledger/trend" className={`group grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-4 lg:grid-cols-[minmax(0,1.5fr)_150px_170px_150px_24px] lg:items-center lg:gap-x-6 lg:px-2 hover:bg-[var(--surface)] ${focus}`}>
                    <span className="min-w-0">
                      <span className="block text-[18px] font-semibold">{t.name}</span>
                      {t.full && <span className="block text-[14px] text-[var(--muted)]">{t.full}</span>}
                    </span>
                    <span className="row-span-2 text-right lg:row-span-1">
                      <span className="text-[28px] font-bold leading-none tracking-tight">{formatNumber(l.value)}</span>
                      <span className="ml-1 text-[14px] text-[var(--muted)]">{t.unit}</span>
                    </span>
                    <span className="lg:order-none"><Status l={l} /></span>
                    <span className="col-span-2 text-[14px] text-[var(--muted)] lg:col-span-1">
                      {l.direction && l.previous !== null ? `${directionWords[l.direction]} ${formatNumber(l.previous)} in Mar 2026` : "First result"}
                      <span className="lg:hidden"> · Range {l.range}</span>
                    </span>
                    <span className="hidden text-[14px] text-[var(--muted)] lg:hidden">{l.range}</span>
                    <Icon name="chevronRight" className="hidden text-[var(--muted)] transition-transform group-hover:translate-x-0.5 lg:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Shell>
  );
}
