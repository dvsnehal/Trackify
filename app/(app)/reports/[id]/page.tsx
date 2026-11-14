import { notFound, redirect } from "next/navigation";
import { deleteReport } from "@/app/actions/data";
import { DeleteForm } from "@/components/delete-form";
import { ButtonLink, Block, Disclaimer, H1, H2, Page, PositionTag } from "@/components/ui";
import { pointText, rangeText } from "@/components/results";
import { formatDate } from "@/lib/format";
import { getSeries } from "@/lib/supabase/confirmed";
import { getContext, roleIn } from "@/lib/supabase/context";

export const metadata = { title: "Report" };

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getContext();
  const { data: report } = await ctx.supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (!report) notFound();
  if (report.status !== "confirmed") redirect(`/reports/${report.id}/confirm`);
  const profile = ctx.profiles.find((p) => p.id === report.profile_id);
  if (!profile) notFound();
  const [series, { data: summary }, signed] = await Promise.all([
    getSeries(ctx.supabase, profile.id),
    ctx.supabase.from("report_summaries").select("text").eq("report_id", report.id).maybeSingle(),
    ctx.supabase.storage.from("reports").createSignedUrl(report.file_path, 300),
  ]);
  const rows = series.flatMap((s) => s.points.filter((p) => p.reportId === report.id).map((p) => ({ s, p })));
  const canWrite = ["owner", "caregiver"].includes(roleIn(ctx, report.org_id) ?? "");

  return (
    <Page hero={<>
      <ButtonLink href={`/p/${profile.id}`} variant="onDark" icon="back" className="border-0 px-0">{profile.display_name}&rsquo;s results</ButtonLink>
      <div className="mt-4 md:flex md:items-end md:justify-between">
        <div><H1>{formatDate(report.report_date)}</H1><p className="mt-2 text-white/85">{report.lab_name ?? "Lab not named"} · {rows.length} {rows.length === 1 ? "result" : "results"}</p></div>
        {signed.data && <ButtonLink href={signed.data.signedUrl} target="_blank" rel="noopener noreferrer" variant="onDark" icon="file" className="mt-5 md:mt-0">View original PDF</ButtonLink>}
      </div>
    </>}>
      <div className="space-y-9">
        {summary && (
          <section aria-labelledby="sum">
            <H2 id="sum">In words</H2>
            <Block className="mt-4"><p className="max-w-[68ch] text-lg">{summary.text}</p><p className="mt-3 text-sm text-muted">Generated from your confirmed values</p><Disclaimer className="mt-2" /></Block>
          </section>
        )}
        <section aria-labelledby="res">
          <H2 id="res" count={rows.length}>Results on this report</H2>
          <table className="mt-3 w-full text-left">
            <thead className="text-sm text-muted"><tr><th scope="col" className="py-2 font-semibold">Test</th><th scope="col" className="py-2 text-right font-semibold">Result</th><th scope="col" className="hidden py-2 pl-5 font-semibold sm:table-cell">Against this report&rsquo;s range</th></tr></thead>
            <tbody>
              {rows.map(({ s, p }) => (
                <tr key={p.resultId} className="border-t-2 border-surface align-top">
                  <th scope="row" className="py-4 pr-3 font-normal">
                    <a className="font-bold underline decoration-track decoration-2 underline-offset-4 hover:decoration-petrol" href={`/p/${profile.id}/t/${s.key}`}>{s.name}</a>
                    <span className="mt-1 block sm:hidden"><PositionTag position={p.position} /></span>
                  </th>
                  <td className="py-4 text-right"><span className="font-display text-2xl font-bold">{p.comparable ? pointText(p) : p.rawValue}</span><span className="block text-sm text-muted">{p.comparable ? s.unit : p.rawUnit}</span></td>
                  <td className="hidden py-4 pl-5 sm:table-cell"><PositionTag position={p.position} /><span className="block text-sm text-muted">{rangeText(p) ?? "No range printed"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {canWrite && (
          <DeleteForm action={deleteReport} id={report.id} summary="Delete this report" word="DELETE" button="Delete report forever"
            warning="This permanently deletes the PDF and every value saved from it. Charts and summaries will no longer include it. This can't be undone." />
        )}
      </div>
    </Page>
  );
}
