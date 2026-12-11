import { ProfileTabs } from "@/components/app-hero";
import { notFound } from "next/navigation";
import { ButtonLink, buttonClass, H1, H2, Notice, Page } from "@/components/ui";
import { revokeDoctorLink } from "@/app/actions/doctor-links";
import { formatDate, todayIST } from "@/lib/format";
import { getContext } from "@/lib/supabase/context";
import { SheetActions } from "./actions";
import { DoctorLinkForm } from "./link-form";
import { buildSheet, SheetArticle } from "./sheet";

export const metadata = { title: "Doctor visit sheet" };

export default async function DoctorSheet({ params, searchParams }: { params: Promise<{ profileId: string }>; searchParams: Promise<{ t?: string | string[]; from?: string; to?: string }> }) {
  const { profileId } = await params;
  const q = await searchParams;
  const ctx = await getContext();
  const profile = ctx.profiles.find((p) => p.id === profileId);
  if (!profile) notFound();
  const [{ data, available, picked, shareText }, { data: links }] = await Promise.all([
    buildSheet(ctx.supabase, profile, q),
    ctx.supabase.from("doctor_links").select("id, expires_at").eq("profile_id", profile.id).gt("expires_at", new Date().toISOString()).order("created_at"),
  ]);
  const { from, to } = data;

  return (
    <Page hero={<>
      <ButtonLink href={`/p/${profile.id}`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}&rsquo;s results</ButtonLink>
      <div className="mt-4"><H1>Doctor visit sheet</H1></div>
      <p className="mt-3 max-w-[56ch] text-white/85">One page to take to an appointment: recent results, your notes, and questions to ask.</p>
    </>}>
      <div className="space-y-9">
        <ProfileTabs profileId={profile.id} current="doctor" />
        {available.length === 0 ? (
          <Notice>There are no saved results between {formatDate(from)} and {formatDate(to)}. Add a report, or choose different dates below.</Notice>
        ) : null}
        <form method="get" className="no-print rounded-block bg-surface p-5">
          <H2>What to include</H2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 md:max-w-xl">
            <div><label htmlFor="from" className="mb-1 block text-sm font-semibold text-muted">From</label><input id="from" name="from" type="date" defaultValue={from} max={todayIST()} className="min-h-13 w-full rounded-field border-2 border-track bg-white px-4 text-lg" /></div>
            <div><label htmlFor="to" className="mb-1 block text-sm font-semibold text-muted">To</label><input id="to" name="to" type="date" defaultValue={to} max={todayIST()} className="min-h-13 w-full rounded-field border-2 border-track bg-white px-4 text-lg" /></div>
          </div>
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold text-muted">Tests</legend>
            <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {available.map((s) => (
                <label key={s.key} className="flex min-h-12 items-center gap-3"><input type="checkbox" name="t" value={s.key} defaultChecked={picked.includes(s.key)} className="size-6 shrink-0" />{s.name}</label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className={buttonClass("secondary", "mt-4")}>Update the sheet</button>
        </form>

        {data.series.length > 0 && (
          <div className="no-print space-y-4">
            <SheetActions title={`${profile.display_name}: lab results`} shareText={shareText} />
            <DoctorLinkForm profileId={profile.id} from={from} to={to} tests={data.series.map((s) => s.key)} />
            {links && links.length > 0 && (
              <ul className="divide-y divide-line border-y border-line">
                {links.map((l) => (
                  <li key={l.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span>Doctor link · works until {new Date(l.expires_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                    <form action={revokeDoctorLink}>
                      <input type="hidden" name="id" value={l.id} /><input type="hidden" name="profile_id" value={profile.id} />
                      <button type="submit" className={buttonClass("quiet")}>Stop this link</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {data.series.length > 0 && <SheetArticle data={data} />}
      </div>
    </Page>
  );
}
