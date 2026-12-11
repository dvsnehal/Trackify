import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileSwitcher, ProfileTabs } from "@/components/app-hero";
import { Icon } from "@/components/icon";
import { SideBySide, TrendCard } from "@/components/results";
import { ButtonLink, Disclaimer, EmptyState, H1, H2, Notice, Page } from "@/components/ui";
import { SORT_MODES, sortSeries, type SortMode } from "@/lib/domain/trends";
import { formatDate } from "@/lib/format";
import { getSeries, type Series } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";

const SORT_LABELS: Record<SortMode, string> = { changed: "Changed most", outside: "Outside the report’s range", az: "A–Z", group: "By group" };

// Sentence split that does not break "26.3" (a stop followed by space and a capital). "It is
// below the range…" belongs to the change sentence before it, so they share a bullet.
const bullets = (text: string) => text.split(/(?<=[.!?])\s+(?=[A-Z])/).reduce<string[]>((acc, x) => {
  if (acc.length && x.startsWith("It is ")) acc[acc.length - 1] += ` ${x}`; else acc.push(x);
  return acc;
}, []).slice(0, 3);

export default async function ProfileHome({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ saved?: string; sort?: string }> }) {
  const { profileId } = await params;
  const { saved, sort: sortParam } = await searchParams;
  const sort: SortMode = SORT_MODES.find((m) => m === sortParam) ?? "changed";
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  const [{ data: reports }, series] = await Promise.all([
    ctx.supabase.from("reports").select("id, status, lab_name, report_date, created_at").eq("profile_id", profile.id).order("report_date", { ascending: false }),
    getSeries(ctx.supabase, profile.id),
  ]);
  const pending = (reports ?? []).filter((r) => ["needs_review", "failed", "unsupported"].includes(r.status));
  const confirmed = (reports ?? []).filter((r) => r.status === "confirmed");
  const latestReport = confirmed[0];
  const { data: summary } = latestReport
    ? await ctx.supabase.from("report_summaries").select("text").eq("report_id", latestReport.id).maybeSingle()
    : { data: null };
  const sorted = sortSeries(series, sort);
  const groups: [string, Series[]][] = sort === "group"
    ? [...new Set(sorted.map((s) => s.category))].map((c) => [c, sorted.filter((s) => s.category === c)])
    : [["", sorted]];
  const points = summary ? bullets(summary.text) : [];
  const pendingLabel = (r: (typeof pending)[number]) => `${r.lab_name ?? "Report"} · ${r.report_date ? formatDate(r.report_date) : `added ${formatDate(r.created_at)}`}`;
  const grid = "grid gap-3 md:grid-cols-2 lg:grid-cols-3";

  return (
    <Page hero={<>
      <ProfileSwitcher profiles={ctx.profiles} activeId={profile.id} />
      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <H1>{profile.display_name}</H1>
          <p className="mt-1 text-sm text-white/85 md:text-base">
            {latestReport ? `Latest report ${formatDate(latestReport.report_date)} · ${series.length} ${series.length === 1 ? "test" : "tests"}` : "No reports yet"}
          </p>
        </div>
        <ButtonLink href={`/p/${profile.id}/add`} icon="plus" className="shrink-0">Add report</ButtonLink>
      </div>
    </>}>
      <div className="space-y-6">
        <ProfileTabs profileId={profile.id} current="trends" />
        {saved && <Notice>Saved. These values now appear in {profile.display_name}&rsquo;s trends.</Notice>}

        {pending.length === 1 && (
          <Link href={`/reports/${pending[0].id}/confirm`} className="flex min-h-12 items-center gap-2 rounded-block bg-sun-soft px-4 py-2 ring-2 ring-above">
            <Icon name="alert" size={18} className="shrink-0 text-above" />
            <span className="min-w-0 truncate"><strong>Waiting for you to check (1)</strong><span className="text-muted"> · {pendingLabel(pending[0])}</span></span>
            <Icon name="chevronRight" className="ml-auto shrink-0" />
          </Link>
        )}
        {pending.length > 1 && (
          <details className="rounded-block bg-sun-soft ring-2 ring-above">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 py-2 font-bold">
              <Icon name="alert" size={18} className="shrink-0 text-above" />Waiting for you to check ({pending.length})
            </summary>
            <ul className="border-t border-above/30 px-4 pb-2">
              {pending.map((r) => (
                <li key={r.id}><Link href={`/reports/${r.id}/confirm`} className="flex min-h-12 items-center justify-between gap-2 underline-offset-4 hover:underline">{pendingLabel(r)}<Icon name="chevronRight" className="shrink-0" /></Link></li>
              ))}
            </ul>
          </details>
        )}

        {series.length === 0 && pending.length === 0 && (
          <EmptyState title="Add your first report">
            Press <strong>Add report</strong> at the top and choose the PDF the lab sent, for example the one that came on WhatsApp. We read the values, you check them against the report, and only then are they saved. Each test&rsquo;s trend starts from there.
          </EmptyState>
        )}

        {series.length > 0 && (
          <section aria-labelledby="trends">
            <h2 id="trends" className="sr-only">Trends</h2>
            <nav aria-label="Sort tests" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
              {SORT_MODES.map((m) => (
                <Link key={m} href={`/p/${profile.id}?sort=${m}`} aria-current={m === sort ? "true" : undefined} scroll={false}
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
          </section>
        )}

        {points.length > 0 && latestReport && (
          <section aria-labelledby="summary" className="rounded-block bg-surface p-5">
            <H2 id="summary">Your latest report, in words</H2>
            <ul className="mt-3 max-w-[68ch] list-disc space-y-1 pl-5">
              <li>{points[0]}</li>
              {points.slice(1).map((b) => <li key={b} className="hidden md:list-item">{b}</li>)}
            </ul>
            {points.length > 1 && (
              <details className="md:hidden">
                <summary className="mt-1 min-h-11 cursor-pointer py-2 font-bold text-petrol">Show more</summary>
                <ul className="list-disc space-y-1 pl-5">{points.slice(1).map((b) => <li key={b}>{b}</li>)}</ul>
              </details>
            )}
            <p className="mt-3 text-sm text-muted">Generated from your confirmed values · <Link className="font-bold underline" href={`/reports/${latestReport.id}`}>{formatDate(latestReport.report_date)} report</Link></p>
            <Disclaimer className="mt-1" />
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
