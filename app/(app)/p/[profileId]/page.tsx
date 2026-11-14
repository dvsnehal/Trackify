import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileSwitcher } from "@/components/app-hero";
import { Icon } from "@/components/icon";
import { ResultBlock, SideBySide } from "@/components/results";
import { Block, ButtonLink, Disclaimer, EmptyState, H1, H2, Notice, Page } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext } from "@/lib/supabase/context";

export default async function ProfileHome({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ saved?: string }> }) {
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
  const confirmed = (reports ?? []).filter((r) => r.status === "confirmed");
  const latestReport = confirmed[0];
  const { data: summary } = latestReport
    ? await ctx.supabase.from("report_summaries").select("text").eq("report_id", latestReport.id).maybeSingle()
    : { data: null };

  // Gauge layout: grouped by where the latest value sits against its own report's range.
  const groups = [
    { id: "outside", title: "Outside the range on the report", items: series.filter((s) => s.latest.position === "above" || s.latest.position === "below") },
    { id: "within", title: "Within the range on the report", items: series.filter((s) => s.latest.position === "within") },
    { id: "norange", title: "No single range on the report", items: series.filter((s) => s.latest.position === null) },
  ].filter((g) => g.items.length);

  return (
    <Page hero={<>
      <ProfileSwitcher profiles={ctx.profiles} activeId={profile.id} />
      <div className="mt-8 md:flex md:items-end md:justify-between">
        <div>
          <H1>{profile.display_name}</H1>
          <p className="mt-2 text-white/85">
            {latestReport ? `Latest report ${formatDate(latestReport.report_date)} · ${series.length} ${series.length === 1 ? "test" : "tests"} on record` : "No reports yet"}
          </p>
        </div>
        <ButtonLink href={`/p/${profile.id}/add`} icon="plus" className="mt-6 w-full md:mt-0 md:w-auto">Add report</ButtonLink>
      </div>
    </>}>
      <div className="space-y-9">
        {saved && <Notice>Saved. These values now appear in {profile.display_name}&rsquo;s results.</Notice>}

        {pending.length > 0 && (
          <section aria-labelledby="pending">
            <H2 id="pending" count={pending.length}>Waiting for you to check</H2>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {pending.map((r) => (
                <li key={r.id}>
                  <Link href={`/reports/${r.id}/confirm`} className="flex min-h-16 items-center justify-between gap-3 rounded-block bg-sun-soft p-5 ring-2 ring-above transition-transform hover:-translate-y-0.5">
                    <span><span className="block text-lg font-bold">{r.lab_name ?? "Report"}</span><span className="text-sm text-muted">{r.report_date ? formatDate(r.report_date) : `Added ${formatDate(r.created_at)}`} · not saved yet</span></span>
                    <Icon name="chevronRight" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {series.length === 0 && pending.length === 0 && (
          <EmptyState title="Add your first report">
            Choose the PDF your lab sent you, for example the one you received on WhatsApp. We read the values, you check them against the report, and only then are they saved.
          </EmptyState>
        )}

        {series.length > 0 && (
          <nav aria-label="More for this person" className="flex flex-wrap gap-3">
            <ButtonLink href={`/p/${profile.id}/timeline`} variant="secondary" icon="calendar">Timeline</ButtonLink>
            <ButtonLink href={`/p/${profile.id}/doctor`} variant="secondary" icon="print">Doctor visit sheet</ButtonLink>
          </nav>
        )}

        {summary && latestReport && (
          <section aria-labelledby="summary">
            <H2 id="summary">Your latest report, in words</H2>
            <Block className="mt-4">
              <p className="max-w-[68ch] text-lg">{summary.text}</p>
              <p className="mt-3 text-sm text-muted">Generated from your confirmed values · <Link className="font-bold underline" href={`/reports/${latestReport.id}`}>{formatDate(latestReport.report_date)} report</Link></p>
              <Disclaimer className="mt-2" />
            </Block>
          </section>
        )}

        {groups.map((g) => (
          <section key={g.id} aria-labelledby={g.id}>
            <H2 id={g.id} count={g.items.length}>{g.title}</H2>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">{g.items.map((s) => <ResultBlock key={s.key} s={s} profileId={profile.id} />)}</ul>
          </section>
        ))}

        {series.length > 0 && (
          <section aria-labelledby="sbs" className="hidden md:block">
            <H2 id="sbs">Recent reports side by side</H2>
            <div className="mt-4"><SideBySide series={series} profileId={profile.id} /></div>
          </section>
        )}

        {confirmed.length > 0 && (
          <section aria-labelledby="reports">
            <H2 id="reports" count={confirmed.length}>Saved reports</H2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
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
