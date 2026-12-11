import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileTabs, ResultsViews } from "@/components/app-hero";
import { Icon } from "@/components/icon";
import { ProfileHero } from "@/components/profile-hero";
import { chartPoints, SideBySide, TrendCard } from "@/components/results";
import { EmptyState, H2, Page } from "@/components/ui";
import { SORT_MODES, sortSeries, type SortMode } from "@/lib/domain/trends";
import { formatDate } from "@/lib/format";
import { getSeries, type Series } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";

const SORT_LABELS: Record<SortMode, string> = { changed: "Changed most", outside: "Outside the report’s range", az: "A–Z", group: "By panel" };

export const metadata = { title: "Results" };

export default async function Results({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { profileId } = await params;
  const { sort: sortParam } = await searchParams;
  const sort: SortMode = SORT_MODES.find((m) => m === sortParam) ?? SORT_MODES[0];
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  const [{ data: reports }, series] = await Promise.all([
    ctx.supabase.from("reports").select("id, status, lab_name, report_date, created_at").eq("profile_id", profile.id).order("report_date", { ascending: false }),
    getSeries(ctx.supabase, profile.id),
  ]);
  const confirmed = (reports ?? []).filter((r) => r.status === "confirmed");
  const latestReport = confirmed[0];
  // One result, or no numbers: nothing to trend yet, so these sit collapsed under the panels.
  const quiet = (s: Series) => s.points.length === 1 || chartPoints(s).length === 0;
  const sorted = sortSeries(series, sort).filter((s) => !quiet(s));
  const collapsed = sortSeries(series.filter(quiet), "az");
  const groups: [string, Series[]][] = sort === "group"
    ? [...new Set(sorted.map((s) => s.category))].map((c) => [c, sorted.filter((s) => s.category === c)])
    : [["", sorted]];
  const grid = "grid gap-3 md:grid-cols-2 lg:grid-cols-3";

  return (
    <Page hero={<ProfileHero profiles={ctx.profiles} profile={profile}
      line={latestReport ? `Latest report ${formatDate(latestReport.report_date)} · ${series.length} ${series.length === 1 ? "test" : "tests"}` : "No reports yet"} />}>
      <div className="space-y-6">
        <ProfileTabs profileId={profile.id} current="results" />
        <ResultsViews profileId={profile.id} current="trends" />
        {series.length === 0 && (
          <EmptyState title="Add your first report">
            Press <strong>Add report</strong> at the top and choose the PDF the lab sent, for example the one that came on WhatsApp. We read the values, you check them against the report, and only then are they saved. Each test&rsquo;s trend starts from there.
          </EmptyState>
        )}

        {series.length > 0 && (
          <section aria-labelledby="trends">
            <h2 id="trends" className="sr-only">Trends</h2>
            <nav aria-label="Sort tests" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
              {SORT_MODES.map((m) => (
                <Link key={m} href={`/p/${profile.id}/results?sort=${m}`} aria-current={m === sort ? "true" : undefined} scroll={false}
                  className={`flex min-h-10 shrink-0 items-center rounded-full border-2 px-3.5 text-sm font-semibold ${m === sort ? "border-petrol bg-petrol text-white" : "border-track text-ink hover:border-petrol"}`}>
                  {SORT_LABELS[m]}
                </Link>
              ))}
            </nav>
            {groups.map(([title, items]) => (
              <div key={title} className="mt-3">
                {title && <h3 className="mb-2 mt-5 font-display text-lg font-bold">{title}</h3>}
                <ul className={grid}>{items.map((s) => <TrendCard key={s.key} s={s} profileId={profile.id} />)}</ul>
              </div>
            ))}
            {collapsed.length > 0 && (
              <details className="mt-6 rounded-block border-2 border-surface">
                <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-bold"><Icon name="chevronDown" />One result so far, or not a number ({collapsed.length})</summary>
                <ul className={`${grid} p-3`}>{collapsed.map((s) => <TrendCard key={s.key} s={s} profileId={profile.id} />)}</ul>
              </details>
            )}
          </section>
        )}

        {series.length > 0 && confirmed.length > 1 && (
          <section aria-labelledby="sbs">
            <H2 id="sbs">Reports side by side</H2>
            <div className="mt-3"><SideBySide series={sortSeries(series, "az")} profileId={profile.id} /></div>
          </section>
        )}

        {confirmed.length > 0 && (
          <section aria-labelledby="reports">
            <H2 id="reports" count={confirmed.length}>Saved reports</H2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {confirmed.map((r) => (
                <li key={r.id}>
                  <Link href={`/reports/${r.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3 hover:bg-surface">
                    <span><span className="font-bold">{formatDate(r.report_date)}</span><span className="text-muted"> · {r.lab_name ?? "Lab not named"}</span></span>
                    <Icon name="chevronRight" className="shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Page>
  );
}
