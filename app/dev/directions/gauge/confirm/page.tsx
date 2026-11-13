import { Icon } from "../../icons";
import { draft } from "../../data";
import { displayFont, focus, ghostBtn, primaryBtn, Shell } from "../ui";

type Row = { id: string; name: string; original: string; value: string; unit: string; range: string; reason?: string };
const input = `min-h-[52px] w-full rounded-2xl border-2 border-[var(--track)] bg-white px-4 text-[18px] focus:border-[var(--petrol)] ${focus}`;

function Card({ r }: { r: Row }) {
  return (
    <li className={`rounded-[22px] p-5 ${r.reason ? "bg-[#FFF3DC] ring-2 ring-[var(--above)]" : "bg-[var(--surface)]"}`}>
      {r.reason && <p className="mb-3 flex items-start gap-2 text-[16px] font-bold text-[var(--above)]"><Icon name="alert" className="mt-0.5 shrink-0" />{r.reason}</p>}
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-[18px] font-bold">{r.name}</p><p className="text-[14px] text-[var(--muted)]">Printed as: {r.original}</p></div>
        <button type="button" aria-label={`Delete ${r.name}`} className={`grid size-12 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-white ${focus}`}><Icon name="trash" /></button>
      </div>
      <div className="mt-3 grid grid-cols-[1.2fr_1fr] gap-3">
        <label><span className="mb-1 block text-[14px] font-semibold text-[var(--muted)]">Value</span><input className={`${input} ${displayFont} text-[22px] font-bold`} defaultValue={r.value} inputMode="decimal" /></label>
        <label><span className="mb-1 block text-[14px] font-semibold text-[var(--muted)]">Unit</span><input className={input} defaultValue={r.unit} /></label>
      </div>
      <p className="mt-3 text-[15px] text-[var(--muted)]">Range on the report: {r.range}</p>
    </li>
  );
}

export default function GaugeConfirm() {
  return (
    <Shell
      hero={
        <>
          <h1 className={`${displayFont} mt-4 text-[36px] font-bold leading-[1.05] md:text-[52px]`}>Do these match your report?</h1>
          <p className="mt-3 max-w-[52ch] text-[17px] text-white/85">We read 8 results from the PDF. Check each one against the report, then save.</p>
          <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
            <label><span className="mb-1 block text-[14px] font-semibold text-white/85">Lab</span><input className={input + " text-[var(--ink)]"} defaultValue={draft.lab} /></label>
            <label><span className="mb-1 block text-[14px] font-semibold text-white/85">Report date</span><input type="date" className={input + " text-[var(--ink)]"} defaultValue={draft.date} /></label>
            <button type="button" className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border-2 border-white px-5 text-[16px] font-bold ${focus}`}><Icon name="file" />View original PDF</button>
          </div>
        </>
      }
    >
      <section aria-labelledby="attn">
        <h2 id="attn" className={`${displayFont} text-[22px] font-bold`}>Please check these first <span className="text-[var(--muted)]">2</span></h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">{draft.attention.map((r) => <Card key={r.id} r={r} />)}</ul>
      </section>
      {draft.sections.map((s) => (
        <section key={s.title} className="mt-9" aria-labelledby={s.title}>
          <h2 id={s.title} className={`${displayFont} text-[22px] font-bold`}>{s.title}</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">{s.rows.map((r) => <Card key={r.id} r={r} />)}</ul>
        </section>
      ))}
      <button type="button" className={`${ghostBtn} mt-6`}><Icon name="plus" />Add a missing test</button>
      <div className="sticky bottom-0 -mx-4 mt-8 bg-white/95 px-4 py-3 md:-mx-8 md:px-8">
        <button type="button" className={`${primaryBtn} w-full md:w-auto`}><Icon name="check" />These values are correct — Save</button>
      </div>
    </Shell>
  );
}
