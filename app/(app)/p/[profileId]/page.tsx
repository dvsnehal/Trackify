import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileTabs } from "@/components/app-hero";
import { Icon } from "@/components/icon";
import { ProfileHero } from "@/components/profile-hero";
import { TrendCard } from "@/components/results";
import { ButtonLink, Disclaimer, EmptyState, H2, Notice, Page } from "@/components/ui";
import { summaryBullets } from "@/lib/domain/summary";
import { sortSeries } from "@/lib/domain/trends";
import { formatDate } from "@/lib/format";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";

export const metadata = { title: "Today" };

// Panel ruling M8: Today = what needs the person, then the latest report in plain words, then the
// biggest changes. No AI on this screen (M2), no scores, no streaks.
export default async function Today({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { profileId } = await params;
  const { saved } = await searchParams;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  const [{ data: reports }, series] = await Promise.all([
    ctx.supabase.from("reports").select("id, status, lab_name, report_date, created_at").eq("profile_id", profile.id).order("report_date", { ascending: false }),
    getSeries(ctx.supabase, profile.id),
  ]);
  const pending = (reports ?? []).filter((r) => ["needs_review", "failed", "unsupported"].includes(r.status));
  const latestReport = (reports ?? []).find((r) => r.status === "confirmed");
  const { data: summary } = latestReport
    ? await ctx.supabase.from("report_summaries").select("text").eq("report_id", latestReport.id).maybeSingle()
    : { data: null };
  const bullets = summary ? summaryBullets(summary.text) : [];
  const changed = sortSeries(series.filter((s) => s.previous), "changed").slice(0, 3);
  const label = (r: (typeof pending)[number]) => `${r.lab_name ?? "Report"} · ${r.report_date ? formatDate(r.report_date) : `added ${formatDate(r.created_at)}`}`;

  return (
    <Page hero={<ProfileHero profiles={ctx.profiles} profile={profile}
      line={latestReport ? `Latest report ${formatDate(latestReport.report_date)}` : "No reports yet"} />}>
      <div className="space-y-7">
        <ProfileTabs profileId={profile.id} current="today" />
        {saved && <Notice>Saved. These values now appear in {profile.display_name}&rsquo;s results.</Notice>}

        {!latestReport && pending.length === 0 ? (
          <EmptyState title="Add your first report">
            Press <strong>Add report</strong> at the top and choose the PDF the lab sent, for example the one that came on WhatsApp. We read the values, you check them against the report, and only then are they saved. Each test&rsquo;s trend starts from there.
          </EmptyState>
        ) : (
          <section aria-labelledby="needs">
            <H2 id="needs" count={pending.length || undefined}>Needs you</H2>
            {pending.length ? (
              <ul className="mt-3 space-y-2">
                {pending.map((r) => (
                  <li key={r.id}>
                    <Link href={`/reports/${r.id}/confirm`} className="flex min-h-14 items-center gap-3 rounded-block bg-sun-soft px-4 py-3 ring-2 ring-above">
                      <Icon name="alert" className="shrink-0 text-above" />
                      <span className="min-w-0"><strong className="block">Check this report before it is saved</strong><span className="text-sm text-muted [overflow-wrap:anywhere]">{label(r)}</span></span>
                      <Icon name="chevronRight" className="ml-auto shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-muted">Nothing needs you right now.</p>}
          </section>
        )}

        {bullets.length > 0 && latestReport && (
          <section aria-labelledby="summary" className="rounded-block bg-surface p-5">
            <H2 id="summary">Your latest report, in words</H2>
            <ul className="mt-3 max-w-[68ch] list-disc space-y-1 pl-5">{bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            <p className="mt-3 text-sm text-muted">Generated from your confirmed values · <Link className="font-bold underline" href={`/reports/${latestReport.id}`}>{formatDate(latestReport.report_date)} report</Link></p>
            <Disclaimer className="mt-1" />
          </section>
        )}

        {changed.length > 0 && (
          <section aria-labelledby="changed">
            <div className="flex items-baseline justify-between gap-3">
              <H2 id="changed">Changed most since the last report</H2>
              <Link href={`/p/${profile.id}/results`} className="shrink-0 font-bold text-petrol underline underline-offset-4">All results</Link>
            </div>
            <ul className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">{changed.map((s) => <TrendCard key={s.key} s={s} profileId={profile.id} />)}</ul>
          </section>
        )}
        {series.length > 0 && changed.length === 0 && (
          <ButtonLink href={`/p/${profile.id}/results`} variant="secondary" icon="chart">See all results</ButtonLink>
        )}
      </div>
    </Page>
  );
}
