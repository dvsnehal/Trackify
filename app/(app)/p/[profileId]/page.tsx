import { notFound } from "next/navigation";
import { ProfileSwitcher } from "@/components/app-hero";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { ButtonLink, EmptyState, H1, H2, Notice, Page } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getContext } from "@/lib/supabase/context";

export default async function ProfileHome({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { profileId } = await params;
  const { saved } = await searchParams;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound(); // RLS already hides other people's profiles; this covers bad links
  const { data: reports } = await ctx.supabase.from("reports").select("id, status, lab_name, report_date, created_at").eq("profile_id", profile.id).order("created_at", { ascending: false });
  const pending = (reports ?? []).filter((r) => ["needs_review", "failed", "unsupported"].includes(r.status));
  const confirmedCount = (reports ?? []).filter((r) => r.status === "confirmed").length;
  return (
    <Page hero={<>
      <ProfileSwitcher profiles={ctx.profiles} activeId={profile.id} />
      <div className="mt-8 md:flex md:items-end md:justify-between">
        <div><H1>{profile.display_name}</H1><p className="mt-2 text-white/85">{confirmedCount ? `${confirmedCount} ${confirmedCount === 1 ? "report" : "reports"} saved` : "No reports yet"}</p></div>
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
      {confirmedCount === 0 && pending.length === 0 && (
      <EmptyState title="Add your first report">
        Choose the PDF your lab sent you, for example the one you received on WhatsApp. We read the values, you check them against the report, and only then are they saved.
      </EmptyState>
      )}
      </div>
    </Page>
  );
}
