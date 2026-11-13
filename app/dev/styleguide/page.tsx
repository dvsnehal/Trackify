import { Block, Button, ButtonLink, Disclaimer, EmptyState, Field, H1, H2, Notice, Page, PositionTag, Ruler, SelectField } from "@/components/ui";
import { Icon, type IconName } from "@/components/icon";

const colors = ["petrol", "petrol-2", "ink", "muted", "surface", "track", "sun", "sun-soft", "within", "band", "above", "below", "danger"];
const icons: IconName[] = ["plus", "check", "up", "down", "same", "back", "chevronRight", "chevronDown", "file", "alert", "trash", "settings", "flag", "calendar", "share", "download", "user", "print", "edit", "x"];

export const metadata = { title: "Styleguide" };

export default function Styleguide() {
  return (
    <Page hero={<><p className="text-white/85">Design system</p><H1>Styleguide</H1></>}>
      <div className="space-y-12">
        <section aria-labelledby="sg-colour"><H2 id="sg-colour">Colour</H2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {colors.map((c) => (
              <li key={c} className="overflow-hidden rounded-field border border-line">
                <div className="h-16" style={{ background: `var(--color-${c})` }} /><p className="px-3 py-2 text-sm font-semibold">{c}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="sg-type"><H2 id="sg-type">Type</H2>
          <div className="mt-4 space-y-3">
            <p className="font-display text-5xl font-bold leading-none">26 <span className="font-sans text-lg font-normal text-muted">ng/mL</span></p>
            <p className="font-display text-4xl font-bold">Sunita Rao</p>
            <p className="font-display text-xl font-bold">Within the range on the report</p>
            <p className="text-lg">Body large. Down from 4.6 on 12 Mar 2026.</p>
            <p>Body. We read 8 results from the PDF. Check each one against the report, then save.</p>
            <p className="text-sm text-muted">Small. Range on the report: 30–100</p>
          </div>
        </section>
        <section aria-labelledby="sg-buttons"><H2 id="sg-buttons">Buttons</H2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button icon="plus">Add report</Button>
            <Button variant="secondary" icon="file">View original PDF</Button>
            <Button variant="quiet">Not now</Button>
            <Button variant="danger" icon="trash">Delete this person</Button>
            <Button disabled>Saving…</Button>
            <span className="rounded-block bg-petrol p-3"><ButtonLink href="#" variant="onDark" icon="download">Export my data</ButtonLink></span>
          </div>
        </section>
        <section aria-labelledby="sg-forms"><H2 id="sg-forms">Form fields</H2>
          <div className="mt-4 grid max-w-xl gap-4">
            <Field label="Name" name="sg-name" defaultValue="Sunita Rao" />
            <Field label="Email" name="sg-email" type="email" hint="We'll send a 6-digit code to this address." />
            <Field label="Value" name="sg-value" defaultValue="21.4" error="We couldn't find this number in the PDF. Please check it." />
            <SelectField label="Relation" name="sg-rel"><option>Mother</option><option>Father</option></SelectField>
          </div>
        </section>
        <section aria-labelledby="sg-result"><H2 id="sg-result">Result block and ruler</H2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[{ n: "Vitamin D", v: 26, u: "ng/mL", lo: 30, hi: 100, p: "below" as const }, { n: "Fasting Glucose", v: 104, u: "mg/dL", lo: 70, hi: 100, p: "above" as const }, { n: "TSH", v: 3.8, u: "µIU/mL", lo: 0.35, hi: 4.94, p: "within" as const }, { n: "HDL Cholesterol", v: 52, u: "mg/dL", lo: 40, hi: null, p: "within" as const }].map((t) => (
              <Block key={t.n}>
                <div className="flex items-start justify-between"><p className="text-lg font-bold">{t.n}</p><p className="text-right"><span className="font-display text-4xl font-bold leading-none">{t.v}</span><span className="block text-sm text-muted">{t.u}</span></p></div>
                <Ruler value={t.v} low={t.lo} high={t.hi} />
                <div className="mt-3"><PositionTag position={t.p} /></div>
              </Block>
            ))}
          </div>
        </section>
        <section aria-labelledby="sg-notices"><H2 id="sg-notices">Messages and empty state</H2>
          <div className="mt-4 space-y-3">
            <Notice>Saved. These values now appear in your charts.</Notice>
            <Notice tone="attention"><strong>We couldn&rsquo;t find this number in the PDF.</strong> Please check it.</Notice>
            <Notice tone="error"><strong>That file isn&rsquo;t a PDF.</strong> Please choose the PDF your lab sent you.</Notice>
            <EmptyState title="No reports yet" action={<Button icon="plus">Add report</Button>}>Add the PDF your lab sent you. We&rsquo;ll read the values and you check them before anything is saved.</EmptyState>
          </div>
        </section>
        <section aria-labelledby="sg-icons"><H2 id="sg-icons">Icons</H2>
          <ul className="mt-4 flex flex-wrap gap-3">{icons.map((i) => <li key={i} className="grid w-24 place-items-center gap-1 rounded-field bg-surface p-3 text-sm"><Icon name={i} size={24} />{i}</li>)}</ul>
        </section>
        <Disclaimer />
      </div>
    </Page>
  );
}
