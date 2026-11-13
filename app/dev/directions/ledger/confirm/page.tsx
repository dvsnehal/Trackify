import { Icon } from "../../icons";
import { draft } from "../../data";
import { primaryBtn, secondaryBtn, Shell, focus } from "../ui";

type Row = { id: string; name: string; original: string; value: string; unit: string; range: string; reason?: string };

const input = `min-h-12 w-full rounded-md border border-[var(--muted)] bg-[var(--surface)] px-3 text-[18px] ${focus}`;

function ResultRow({ r }: { r: Row }) {
  return (
    <li className={`grid grid-cols-[1fr_88px_48px] items-end gap-x-3 gap-y-2 border-b border-[var(--line)] py-4 lg:grid-cols-[minmax(0,1.4fr)_120px_120px_minmax(0,1fr)_48px] lg:items-center lg:px-2 ${r.reason ? "bg-[var(--attn)] px-3 lg:px-4" : ""}`}>
      {r.reason && (
        <p className="col-span-3 flex items-start gap-2 text-[15px] font-semibold text-[var(--above)] lg:col-span-5"><Icon name="alert" className="mt-0.5 shrink-0" />{r.reason}</p>
      )}
      <div className="col-span-3 lg:col-span-1">
        <p className="text-[18px] font-semibold">{r.name}</p>
        <p className="text-[13px] text-[var(--muted)]">On the report: {r.original}</p>
      </div>
      <label className="block">
        <span className="mb-1 block text-[13px] text-[var(--muted)] lg:sr-only">Value for {r.name}</span>
        <input className={`${input} font-bold`} defaultValue={r.value} inputMode="decimal" />
      </label>
      <label className="block">
        <span className="mb-1 block text-[13px] text-[var(--muted)] lg:sr-only">Unit</span>
        <input className={input} defaultValue={r.unit} />
      </label>
      <button type="button" aria-label={`Delete ${r.name}`} className={`grid size-12 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--line)] lg:order-last ${focus}`}><Icon name="trash" /></button>
      <p className="col-span-3 text-[14px] text-[var(--muted)] lg:col-span-1">Range on report: {r.range}</p>
    </li>
  );
}

export default function LedgerConfirm() {
  return (
    <Shell>
      <h1 className="text-[30px] font-bold leading-tight tracking-tight lg:text-[38px]">Check these values</h1>
      <p className="mt-1 max-w-[60ch] text-[var(--muted)]">We read 8 results from your PDF. Compare them with the report, fix anything that is wrong, then save.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_220px_auto] lg:items-end">
        <label className="block"><span className="mb-1 block text-[14px] font-semibold">Lab</span><input className={input} defaultValue={draft.lab} /></label>
        <label className="block"><span className="mb-1 block text-[14px] font-semibold">Report date</span><input className={input} type="date" defaultValue={draft.date} /></label>
        <button type="button" className={secondaryBtn}><Icon name="file" />View original PDF</button>
      </div>

      <section className="mt-9" aria-labelledby="attn">
        <h2 id="attn" className="border-b-2 border-[var(--above)] pb-2 text-[18px] font-bold">2 results need a look</h2>
        <ul>{draft.attention.map((r) => <ResultRow key={r.id} r={r} />)}</ul>
      </section>

      {draft.sections.map((s) => (
        <section key={s.title} className="mt-9" aria-labelledby={`s-${s.title}`}>
          <h2 id={`s-${s.title}`} className="border-b-2 border-[var(--ink)] pb-2 text-[18px] font-bold">{s.title}</h2>
          <ul>{s.rows.map((r) => <ResultRow key={r.id} r={r} />)}</ul>
        </section>
      ))}

      <button type="button" className={`${secondaryBtn} mt-6`}><Icon name="plus" />Add a missing test</button>

      <div className="sticky bottom-0 -mx-4 mt-8 border-t border-[var(--line)] bg-[var(--bg)] px-4 py-3 lg:-mx-12 lg:px-12">
        <button type="button" className={`${primaryBtn} w-full lg:w-auto`}><Icon name="check" />These values are correct — Save</button>
      </div>
    </Shell>
  );
}
