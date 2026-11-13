import Link from "next/link";
import { Icon } from "../icons";
import { directionWords, latest, profiles, tests, type Test } from "../data";
import { formatNumber } from "@/lib/format";
import { displayFont, focus, primaryBtn, Ruler, Shell, Status } from "./ui";

function TestBlock({ t }: { t: Test }) {
  const l = latest(t);
  return (
    <li>
      <Link href="/dev/directions/gauge/trend" className={`block rounded-[22px] bg-[var(--surface)] p-5 transition-transform duration-200 hover:-translate-y-0.5 ${focus}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[18px] font-bold leading-snug">{t.name}</p>
            {t.full && <p className="text-[14px] text-[var(--muted)]">{t.full}</p>}
          </div>
          <p className="shrink-0 text-right">
            <span className={`${displayFont} text-[34px] font-bold leading-none`}>{formatNumber(l.value)}</span>
            <span className="block text-[14px] text-[var(--muted)]">{t.unit}</span>
          </p>
        </div>
        <Ruler t={t} value={l.value} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <Status l={l} />
          <span className="text-[14px] text-[var(--muted)]">
            {l.direction && l.previous !== null ? `${directionWords[l.direction]} ${formatNumber(l.previous)}` : "First result"} · Range {l.range}
          </span>
        </div>
      </Link>
    </li>
  );
}

export default function GaugeHome() {
  const outside = tests.filter((t) => ["above", "below"].includes(latest(t).position ?? ""));
  const within = tests.filter((t) => latest(t).position === "within");
  const other = tests.filter((t) => latest(t).position === null);
  const groups = [
    { title: "Outside the range on the report", items: outside },
    { title: "Within the range on the report", items: within },
    { title: "No single range on the report", items: other },
  ];
  return (
    <Shell
      hero={
        <>
          <nav aria-label="People" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
            {profiles.map((p, i) => (
              <a key={p.id} href="#" aria-current={i === 0 ? "true" : undefined}
                className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-4 text-[16px] font-semibold ${i === 0 ? "bg-white text-[var(--ink)]" : "bg-[var(--petrol-2)] text-white"} ${focus}`}>
                <span className={`grid size-10 place-items-center rounded-full ${displayFont} text-[17px] font-bold ${i === 0 ? "bg-[var(--sun)]" : "bg-[var(--petrol)]"}`}>{p.initial}</span>
                {p.relation}
              </a>
            ))}
          </nav>
          <div className="mt-8 md:flex md:items-end md:justify-between">
            <div>
              <h1 className={`${displayFont} text-[40px] font-bold leading-[1.05] md:text-[56px]`}>Sunita Rao</h1>
              <p className="mt-2 text-[17px] text-white/85">Latest report 14 Sep 2026 · 9 tests on record</p>
            </div>
            <button type="button" className={`${primaryBtn} mt-6 w-full md:mt-0 md:w-auto`}><Icon name="plus" />Add report</button>
          </div>
        </>
      }
    >
      {groups.map((g) => (
        <section key={g.title} className="mb-9" aria-labelledby={g.title}>
          <h2 id={g.title} className={`${displayFont} text-[22px] font-bold`}>{g.title} <span className="text-[var(--muted)]">{g.items.length}</span></h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">{g.items.map((t) => <TestBlock key={t.id} t={t} />)}</ul>
        </section>
      ))}
    </Shell>
  );
}
