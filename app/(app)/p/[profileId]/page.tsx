import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileTabs } from "@/components/app-hero";
import { Icon } from "@/components/icon";
import { ProfileHero } from "@/components/profile-hero";
import { TrendCard } from "@/components/results";
import { ButtonLink, Disclaimer, EmptyState, H2, Notice, Page } from "@/components/ui";
import { summaryBullets } from "@/lib/domain/summary";
import { sortSeries } from "@/lib/domain/trends";
import { daysWaiting, formatDate, timeSince, todayIST } from "@/lib/format";
import { deleteRecheck } from "@/app/actions/rechecks";
import { RecheckForm } from "@/components/recheck-form";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext, isSteward } from "@/lib/supabase/context";

export const metadata = { title: "Today" };

// Panel ruling M8: Today = what needs the person, then the latest report in plain words, then the
// biggest changes. No AI on this screen (M2), no scores, no streaks.
export default async function Today({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { profileId } = await params;
  const { saved } = await searchParams;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  const [{ data: reports }, series, { data: rechecks }, { count: members }] = await Promise.all([
    ctx.supabase.from("reports").select("id, status, lab_name, report_date, created_at").eq("profile_id", profile.id).order("report_date", { ascending: false }),
    getSeries(ctx.supabase, profile.id),
    ctx.supabase.from("recheck_plans").select("id, due_date, set_by, note").eq("profile_id", profile.id).gte("due_date", todayIST()).order("due_date"),
    ctx.supabase.from("organization_members").select("user_id", { count: "exact", head: true }).eq("org_id", profile.org_id),
  ]);
  // Panel M6: caregivers exist but this person hasn't allowed them yet.
  const askConsent = profile.consent_state === "pending" && (members ?? 0) > 1 && isSteward(ctx, profile);
  // A planned recheck joins "Needs you" from two weeks before its date (a date someone set, never one we chose).
  const soon = new Date(Date.parse(`${todayIST()}T12:00:00+05:30`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const near = (rechecks ?? []).filter((r) => r.due_date <= soon);
  const who = (r: { set_by: string }) => (r.set_by === "doctor" ? "set by the doctor" : "set by you");
  const pending = (reports ?? []).filter((r) => ["needs_review", "failed", "unsupported"].includes(r.status));
  const latestReport = (reports ?? []).find((r) => r.status === "confirmed");
  const { data: summary } = latestReport
    ? await ctx.supabase.from("report_summaries").select("text").eq("report_id", latestReport.id).maybeSingle()
    : { data: null };
  const bullets = summary ? summaryBullets(summary.text) : [];
  // The example space (M7) is offered only until the account's first confirmed report.
  const { count: confirmedAnywhere } = latestReport ? { count: 1 } : await ctx.supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "confirmed");
  const changed = sortSeries(series.filter((s) => s.previous), "changed").slice(0, 3);
  const waited = (r: { created_at: string }) => { const d = daysWaiting(r.created_at); return d === 0 ? "added today" : `waiting ${d} ${d === 1 ? "day" : "days"}`; };
  const label = (r: (typeof pending)[number]) => `${r.lab_name ?? "Report"} · ${r.report_date ? formatDate(r.report_date) : `added ${formatDate(r.created_at)}`} · ${waited(r)}`;

  return (
    <Page hero={<ProfileHero profiles={ctx.profiles} profile={profile}
      line={latestReport ? `Latest report ${formatDate(latestReport.report_date)}${latestReport.report_date ? ` · ${timeSince(latestReport.report_date)}` : ""}` : "No reports yet"} />}>
      <div className="space-y-7">
        <ProfileTabs profileId={profile.id} current="today" />
        {saved && (
          <div className="rounded-block bg-surface p-5">
            <Notice>Saved. These values now appear in {profile.display_name}&rsquo;s results.</Notice>
            <H2>Did the doctor say when to recheck?</H2>
            <p className="mt-1 text-muted">If they gave a date or a time frame, note it here and it will show on Today as it comes near. If not, you can skip this.</p>
            <RecheckForm profileId={profile.id} />
          </div>
        )}

        {askConsent && (
          <Link href={`/p/${profile.id}/edit#sharing`} className="flex min-h-14 items-center gap-3 rounded-block bg-surface px-4 py-3">
            <Icon name="user" className="shrink-0" />
            <span className="min-w-0"><strong className="block">Ask {profile.display_name} to allow your caregivers</strong><span className="text-sm text-muted">Until then, only you see these reports</span></span>
            <Icon name="chevronRight" className="ml-auto shrink-0" />
          </Link>
        )}

        {!latestReport && pending.length === 0 ? (
          <EmptyState title="Add your first report">
            Press <strong>Add report</strong> at the top and choose the PDF the lab sent, for example the one that came on WhatsApp. We read the values, you check them against the report, and only then are they saved. Each test&rsquo;s trend starts from there.
            {!confirmedAnywhere && <> <Link href="/example" className="font-bold text-petrol underline underline-offset-4">See an example with made-up values</Link>.</>}
          </EmptyState>
        ) : (
          <section aria-labelledby="needs">
            <H2 id="needs" count={pending.length + near.length || undefined}>Needs you</H2>
            {near.length > 0 && (
              <ul className="mt-3 space-y-2">
                {near.map((r) => (
                  <li key={r.id} className="flex min-h-14 items-center gap-3 rounded-block bg-surface px-4 py-3">
                    <Icon name="calendar" className="shrink-0" />
                    <span className="min-w-0"><strong className="block">Recheck planned for {formatDate(r.due_date)}</strong><span className="text-sm text-muted">{who(r)}{r.note ? ` · ${r.note}` : ""}</span></span>
                  </li>
                ))}
              </ul>
            )}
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
            ) : near.length === 0 && <p className="mt-2 text-muted">Nothing needs you right now.</p>}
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
        {latestReport && (
          <section aria-labelledby="rechecks">
            <H2 id="rechecks">Planned rechecks</H2>
            {rechecks?.length ? (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {rechecks.map((r) => (
                  <li key={r.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span><strong>{formatDate(r.due_date)}</strong><span className="text-muted"> · {who(r)}{r.note ? ` · ${r.note}` : ""}</span></span>
                    <form action={deleteRecheck}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="profile_id" value={profile.id} />
                      <button type="submit" aria-label={`Remove the recheck on ${formatDate(r.due_date)}`} className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"><Icon name="trash" /></button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-muted">None yet. Only dates the doctor gave or you chose are kept here.</p>}
            {!saved && (
              <details className="mt-3">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold text-petrol"><Icon name="plus" />Add a recheck date</summary>
                <RecheckForm profileId={profile.id} />
              </details>
            )}
          </section>
        )}

        {series.length > 0 && changed.length === 0 && (
          <ButtonLink href={`/p/${profile.id}/results`} variant="secondary" icon="chart">See all results</ButtonLink>
        )}
      </div>
    </Page>
  );
}
