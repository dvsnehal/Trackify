import { redirect } from "next/navigation";
import { TrendCard } from "@/components/results";
import { ButtonLink, H1, Page } from "@/components/ui";
import { exampleSeries, EXAMPLE_NAME } from "@/lib/reports/example";
import { sortSeries } from "@/lib/domain/trends";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Example" };

// Panel ruling M7: read-only, watermarked, made-up values from the synthetic fixtures. It is gone
// once the account has its first confirmed report.
export default async function Example() {
  const ctx = await getContext();
  const { count } = await ctx.supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "confirmed");
  if (count) redirect(ctx.profiles[0] ? `/p/${ctx.profiles[0].id}` : "/");
  const series = sortSeries(await exampleSeries(ctx.supabase), "group");
  const panels = [...new Set(series.map((s) => s.category))];
  const back = ctx.profiles[0] ? `/p/${ctx.profiles[0].id}` : "/";

  return (
    <Page hero={<>
      <ButtonLink href={back} variant="onDark" icon="back" className="border-0 px-0">Back to your own space</ButtonLink>
      <div className="mt-4"><H1>{EXAMPLE_NAME}</H1></div>
      <p className="mt-2 max-w-[60ch] text-white/85">What the app looks like after five reports. Every value here is made up.</p>
    </>}>
      <p role="note" className="sticky top-0 z-20 -mx-4 mb-6 bg-sun px-4 py-2 text-center font-bold md:mx-0 md:rounded-full">
        Example only: made-up values, not a real person. Nothing here can be changed, exported or shared.
      </p>
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
          <p className="mt-40 -rotate-12 text-center font-display text-7xl font-bold text-ink/5 md:text-9xl">EXAMPLE</p>
        </div>
        {panels.map((c) => (
          <section key={c} aria-labelledby={`ex-${c}`} className="mb-6">
            <h2 id={`ex-${c}`} className="mb-2 font-display text-lg font-bold">{c}</h2>
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{series.filter((s) => s.category === c).map((s) => <TrendCard key={s.key} s={s} profileId={null} />)}</ul>
          </section>
        ))}
      </div>
    </Page>
  );
}
