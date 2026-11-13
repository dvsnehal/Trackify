import { Icon } from "../../icons";
import { draft } from "../../data";
import { focus, primaryBtn, secondaryBtn, Shell, slabFont } from "../ui";

type Row = { id: string; name: string; original: string; value: string; unit: string; range: string; reason?: string };
const input = `min-h-12 w-full rounded-[3px] border-2 border-[var(--line)] bg-white px-3 text-[18px] focus:border-[var(--ink)] ${focus}`;
const cols = "md:grid md:grid-cols-[minmax(0,1.5fr)_130px_130px_minmax(0,1fr)_48px] md:items-center md:gap-4";

// Laid out like the lab report itself (Test | Result | Unit | Range), so checking is line-by-line.
function Line({ r }: { r: Row }) {
  return (
    <li className={`border-b border-[var(--line)] py-4 ${r.reason ? "bg-[var(--gold-soft)] px-3 shadow-[inset_0_3px_0_var(--gold)]" : ""}`}>
      {r.reason && <p className="mb-3 flex items-start gap-2 text-[15px] font-bold"><Icon name="alert" className="mt-0.5 shrink-0 text-[var(--above)]" />{r.reason}</p>}
      <div className={cols}>
        <div><p className="text-[18px] font-bold">{r.name}</p><p className="text-[13px] text-[var(--muted)]">{r.original}</p></div>
        <div className="mt-3 grid grid-cols-[1fr_1fr_48px] items-end gap-3 md:contents">
          <label><span className="mb-1 block text-[13px] font-bold md:sr-only">Result</span><input className={`${input} ${slabFont} text-[20px] font-bold`} defaultValue={r.value} inputMode="decimal" /></label>
          <label><span className="mb-1 block text-[13px] font-bold md:sr-only">Unit</span><input className={input} defaultValue={r.unit} /></label>
          <button type="button" aria-label={`Delete ${r.name}`} className={`grid size-12 place-items-center rounded-[3px] text-[var(--muted)] hover:bg-[var(--soft)] md:order-last ${focus}`}><Icon name="trash" /></button>
        </div>
        <p className="mt-2 text-[15px] text-[var(--muted)] md:mt-0"><span className="md:hidden">Range: </span>{r.range}</p>
      </div>
    </li>
  );
}

export default function ReportCardConfirm() {
  return (
    <Shell>
      <h1 className={`${slabFont} text-[32px] font-bold leading-tight md:text-[44px]`}>Check against your report</h1>
      <p className="mt-1 max-w-[60ch] text-[var(--muted)]">8 results were read from the PDF. Go down the list with the report beside you, correct anything that differs, then save.</p>
      <div className="mt-6 grid gap-4 bg-[var(--soft)] p-4 md:grid-cols-[1fr_220px_auto] md:items-end">
        <label><span className="mb-1 block text-[14px] font-bold">Lab</span><input className={input} defaultValue={draft.lab} /></label>
        <label><span className="mb-1 block text-[14px] font-bold">Report date</span><input type="date" className={input} defaultValue={draft.date} /></label>
        <button type="button" className={secondaryBtn}><Icon name="file" />View original PDF</button>
      </div>

      <div className={`${cols} mt-8 hidden border-b-[3px] border-[var(--ink)] pb-2 text-[13px] font-bold md:grid`}><span>Test</span><span>Result</span><span>Unit</span><span>Range on report</span><span /></div>
      <section aria-labelledby="attn">
        <h2 id="attn" className={`${slabFont} mt-6 text-[19px] font-bold`}>Check these two first</h2>
        <ul>{draft.attention.map((r) => <Line key={r.id} r={r} />)}</ul>
      </section>
      {draft.sections.map((s) => (
        <section key={s.title} aria-labelledby={s.title}>
          <h2 id={s.title} className={`${slabFont} mt-7 text-[19px] font-bold`}>{s.title}</h2>
          <ul>{s.rows.map((r) => <Line key={r.id} r={r} />)}</ul>
        </section>
      ))}
      <button type="button" className={`${secondaryBtn} mt-6`}><Icon name="plus" />Add a missing test</button>
      <div className="sticky bottom-0 -mx-4 mt-8 border-t-[3px] border-[var(--ink)] bg-white px-4 py-3 md:-mx-8 md:px-8">
        <button type="button" className={`${primaryBtn} w-full md:w-auto`}><Icon name="check" />These values are correct — Save</button>
      </div>
    </Shell>
  );
}
